export class Problem extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
const fail = (message) => {
  throw new Problem(422, message);
};
function shape(input, fields) {
  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input) ||
    Object.keys(input).some((k) => !fields.includes(k))
  )
    fail("Проверьте структуру объекта");
}
function text(value, limit, field) {
  if (typeof value !== "string" || !value.trim() || value.length > limit)
    fail(field + ": введите от 1 до " + limit + " символов");
  return value.trim();
}
function integer(value, min, max, field) {
  if (!Number.isSafeInteger(value) || value < min || value > max)
    fail(field + ": нужно целое число от " + min + " до " + max);
  return value;
}
// Price is in kopecks, quantity in hundredths. Round half up on each line.
const rounded = (a, b) => Number((BigInt(a) * BigInt(b) + 50n) / 100n);
export function calculate(data) {
  shape(data, ["name", "reserve", "items"]);
  const name = text(data.name, 80, "Название проекта");
  const reserve = integer(data.reserve, 0, 100, "Резерв");
  if (
    !Array.isArray(data.items) ||
    !data.items.length ||
    data.items.length > 100
  )
    fail("Добавьте от 1 до 100 позиций");
  const lines = data.items.map((row, i) => {
    shape(row, ["title", "unit", "quantity", "price"]);
    const label = "Строка " + (i + 1) + " · ";
    const title = text(row.title, 80, label + "название");
    const unit = text(row.unit, 12, label + "единица");
    const quantity = integer(
      row.quantity,
      1,
      1000000,
      label + "количество в сотых",
    );
    const price = integer(row.price, 0, 1000000000, label + "цена в копейках");
    return { title, unit, quantity, price, amount: rounded(quantity, price) };
  });
  const subtotal = lines.reduce((sum, row) => sum + row.amount, 0);
  const extra = rounded(subtotal, reserve);
  return { name, reserve, lines, subtotal, extra, total: subtotal + extra };
}
