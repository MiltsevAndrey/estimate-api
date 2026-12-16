import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { makeServer } from "../src/app.js";
import { calculate } from "../src/model.js";
const item = { title: "Монтаж", unit: "ч", price: 120000, quantity: 250 };
const data = {
  name: "Мастерская",
  items: [item, { ...item, quantity: 100, price: 200000 }],
  reserve: 10,
};
test("Дробное количество и резерв", () =>
  assert.deepEqual(calculate(data), {
    name: data.name,
    reserve: 10,
    lines: [
      { ...item, amount: 300000 },
      { ...data.items[1], amount: 200000 },
    ],
    subtotal: 500000,
    extra: 50000,
    total: 550000,
  }));
test("Половина копейки округляется вверх дважды", () =>
  assert.equal(
    calculate({
      ...data,
      reserve: 50,
      items: [{ ...item, price: 1, quantity: 50 }],
    }).total,
    2,
  ));
test("Максимальный итог без потери точности", () =>
  assert.equal(
    calculate({
      ...data,
      reserve: 100,
      items: Array(100).fill({ ...item, price: 1e9, quantity: 1e6 }),
    }).total,
    2e15,
  ));
test("Бесплатная позиция допустима", () =>
  assert.equal(
    calculate({ ...data, items: [{ ...item, price: 0 }] }).total,
    0,
  ));
for (const [name, patch] of Object.entries({
  "Пустое название": { name: " " },
  "Нет строк": { items: [] },
  "101 строка": { items: Array(101).fill(item) },
  "Лишнее поле": { total: 1 },
  "Резерв выше 100": { reserve: 101 },
  "Дробные копейки": { items: [{ ...item, price: 0.5 }] },
  "Отрицательная цена": { items: [{ ...item, price: -1 }] },
  "Нулевой объём": { items: [{ ...item, quantity: 0 }] },
}))
  test(name, () =>
    assert.throws(() => calculate({ ...data, ...patch }), { status: 422 }),
  );
async function start(t, path) {
  const app = makeServer(path);
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  t.after(() => {
    if (app.listening) app.close();
  });
  return {
    app,
    call: (
      route,
      method = "GET",
      body,
      headers = { "content-type": "application/json" },
    ) =>
      fetch("http://127.0.0.1:" + app.address().port + route, {
        method,
        headers,
        body,
      }),
  };
}
const base = "/api/estimates";
const body = JSON.stringify(data);
test("HTTP: расчёт без записи, создание, список, изменение, удаление", async (t) => {
  const { call } = await start(t);
  assert.equal((await (await call("/health")).json()).status, "ok");
  assert.equal(
    (await (await call("/api/calculate", "POST", body)).json()).total,
    550000,
  );
  assert.deepEqual(await (await call(base)).json(), []);
  const res = await call(base, "POST", body);
  assert.equal(res.status, 201);
  const row = await res.json();
  const url = base + "/" + row.id;
  assert.deepEqual(await (await call(url)).json(), row);
  assert.equal((await (await call(base)).json())[0].id, row.id);
  assert.equal(
    (
      await (
        await call(url, "PUT", JSON.stringify({ ...data, reserve: 0 }))
      ).json()
    ).total,
    500000,
  );
  assert.equal((await call(url, "DELETE")).status, 204);
  assert.equal((await call(url)).status, 404);
});
test("HTTP: 400, 413, 415, 422 и отсутствие записи", async (t) => {
  const { call } = await start(t);
  for (const [payload, status] of [
    ["{", 400],
    ["x".repeat(131073), 413],
    ["null", 422],
  ])
    assert.equal((await call(base, "POST", payload)).status, status);
  assert.equal((await call(base, "POST", body, {})).status, 415);
  assert.deepEqual(await (await call(base)).json(), []);
});
test("CORS: Pages, localhost и чужой домен", async (t) => {
  const { call } = await start(t);
  for (const origin of [
    "https://miltsevandrey.github.io",
    "http://localhost:5173",
  ]) {
    const r = await call(base, "OPTIONS", undefined, { origin });
    assert.equal(r.status, 204);
    assert.equal(r.headers.get("access-control-allow-origin"), origin);
  }
  assert.equal(
    (await call(base, "GET", undefined, { origin: "https://other.invalid" }))
      .status,
    403,
  );
});
test("После перезапуска запись читается из SQLite", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "estimate-"));
  const path = join(dir, "test.db");
  const one = await start(t, path);
  const saved = await (await one.call(base, "POST", body)).json();
  const close = async (app) => {
    const done = once(app, "close");
    app.close();
    await done;
  };
  await close(one.app);
  const two = await start(t, path);
  assert.deepEqual(await (await two.call(base + "/" + saved.id)).json(), saved);
  await close(two.app);
  rmSync(dir, { recursive: true });
});
