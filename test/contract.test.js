import { test } from "node:test";
import assert from "node:assert/strict";
import spec from "../docs/openapi.json" with { type: "json" };
import { calculate } from "../src/model.js";
test("Документация: пример и ключи ответа совпадают с кодом", () => {
  const schemas = spec.components.schemas;
  const result = calculate(schemas.Input.example);
  assert.equal(result.total, 550000);
  assert.deepEqual(
    Object.keys(result).sort(),
    [...schemas.Calculation.required].sort(),
  );
  assert.deepEqual(
    Object.keys(result.lines[0]).sort(),
    [...schemas.Line.required].sort(),
  );
});
