// Run: node client/src/utils/cashReport.test.js
import assert from "node:assert/strict";
import { generateCashReport, monthWeeks, splitAmount } from "./cashReport.js";

const sum = (xs) => xs.reduce((a, b) => a + b, 0);

for (let i = 0; i < 200; i += 1) {
  const parts = splitAmount(40000, 12, 100);
  assert.equal(parts.length, 12);
  assert.equal(sum(parts), 40000);
  assert.ok(parts.every((p) => Number.isInteger(p) && p >= 100));
}
assert.throws(() => splitAmount(500, 6, 100));

assert.deepEqual(monthWeeks(2026, 2).at(-1), [22, 28]);
assert.deepEqual(monthWeeks(2026, 12).at(-1), [22, 31]);

const heads = ["Tea", "Coffee", "Petty Cash"];
const base = { year: 2026, month: 11, total: 40000, heads, minRows: 3, maxRows: 6, minAmount: 100 };

for (let i = 0; i < 100; i += 1) {
  const rows = generateCashReport({ ...base, mode: "random" });
  assert.equal(sum(rows.map((r) => r.amount)), 40000);
  assert.ok(rows.length >= 3 && rows.length <= 6);
  assert.ok(rows.every((r) => heads.includes(r.head) && r.day >= 1 && r.day <= 30 && r.crdr === "DR"));
  assert.ok(rows.every((r, j) => j === 0 || rows[j - 1].day <= r.day));

  const weekly = generateCashReport({ ...base, total: 40001, mode: "weekly", crdr: "CR" });
  assert.equal(sum(weekly.map((r) => r.amount)), 40001);
  const perWeek = [1, 2, 3, 4].map((w) => sum(weekly.filter((r) => r.week === w).map((r) => r.amount)));
  assert.deepEqual(perWeek.slice(0, 3), [10000, 10000, 10000]);
  const [from, to] = monthWeeks(2026, 11)[1];
  assert.ok(weekly.filter((r) => r.week === 2).every((r) => r.day >= from && r.day <= to));
}

// Tiny amount: entry count is capped so every entry still meets the minimum.
const small = generateCashReport({ ...base, total: 250, mode: "random" });
assert.equal(small.length, 2);
assert.throws(() => generateCashReport({ ...base, heads: [], mode: "random" }));

console.log("cashReport tests passed");
