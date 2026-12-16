import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { calculate, Problem } from "./model.js";

async function input(req) {
  if (
    req.headers["content-type"]?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  )
    throw new Problem(415, "Требуется application/json");
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 131072) throw new Problem(413, "Тело запроса превышает 128 КиБ");
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    throw new Problem(400, "Некорректный JSON");
  }
}

export function makeServer(path = ":memory:") {
  const db = new DatabaseSync(path);
  db.exec(
    "CREATE TABLE IF NOT EXISTS estimates(id TEXT PRIMARY KEY, body TEXT NOT NULL)",
  );
  const find = db.prepare("SELECT body FROM estimates WHERE id=?");
  const insert = db.prepare("INSERT INTO estimates VALUES(?,?)");
  const update = db.prepare("UPDATE estimates SET body=? WHERE id=?");
  const remove = db.prepare("DELETE FROM estimates WHERE id=?");
  const list = db.prepare("SELECT body FROM estimates ORDER BY rowid DESC");
  const server = createServer(async (req, res) => {
    const send = (code, value) => {
      res.writeHead(code, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(JSON.stringify(value));
    };
    try {
      const origin = req.headers.origin;
      if (origin) {
        const valid =
          /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
          origin === "https://miltsevandrey.github.io" ||
          origin === process.env.WEB_ORIGIN;
        if (!valid) throw new Problem(403, "Этот адрес клиента не разрешён");
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Vary", "Origin");
        res.setHeader(
          "Access-Control-Allow-Methods",
          "GET,POST,PUT,DELETE,OPTIONS",
        );
        res.setHeader("Access-Control-Allow-Headers", "Content-Type");
        res.setHeader("Access-Control-Allow-Private-Network", "true");
      }
      const method = req.method;
      if (method === "OPTIONS") return send(204);
      const url = req.url.split("?")[0];
      if (url === "/health" && method === "GET")
        return send(200, { status: "ok" });
      if (url === "/api/calculate" && method === "POST")
        return send(200, calculate(await input(req)));
      if (url === "/api/estimates") {
        if (method === "GET")
          return send(
            200,
            list.all().map(({ body }) => {
              const { id, name, total } = JSON.parse(body);
              return { id, name, total };
            }),
          );
        if (method === "POST") {
          const row = { id: randomUUID(), ...calculate(await input(req)) };
          insert.run(row.id, JSON.stringify(row));
          return send(201, row);
        }
      }
      const id = url.match(/^\/api\/estimates\/([0-9a-f-]{36})$/)?.[1];
      if (id) {
        const data = method === "PUT" ? calculate(await input(req)) : null;
        const entry = find.get(id);
        if (!entry) throw new Problem(404, "Смета не найдена");
        if (method === "GET") return send(200, JSON.parse(entry.body));
        if (method === "PUT") {
          const row = { id, ...data };
          update.run(JSON.stringify(row), id);
          return send(200, row);
        }
        if (method === "DELETE") {
          remove.run(id);
          return send(204);
        }
      }
      throw new Problem(404, "Маршрут не найден");
    } catch (error) {
      if (error instanceof Problem)
        return send(error.status, { error: error.message });
      console.error(error);
      send(500, { error: "Ошибка сервера" });
    }
  });
  server.once("close", () => db.close());
  return server;
}
