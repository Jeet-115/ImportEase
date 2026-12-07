// Run: node client/src/utils/cashReport.test.js
import assert from "node:assert/strict";
import { generateCashReport, monthWeeks, splitAmount } from "./cashReport.js";

const sum = (xs) => xs.reduce((a, b) => a + b, 0);

for (let i = 0; i < 200; i += 1) {
  const parts = splitAmount(40000, 12, 100);
  assert.equal(sum(parts), 40000);
  assert.ok(parts.every((p) => Number.isInteger(p) && p >= 100));
}
assert.throws(() => splitAmount(500, 6, 100));

// Dec 2026 starts on a Tuesday: weeks are 1-6, 7-13, 14-20, 21-27, 28-31.
assert.deepEqual(
  monthWeeks(2026, 12).map((w) => [w[0], w.at(-1)]),
  [[1, 6], [7, 13], [14, 20], [21, 27], [28, 31]],
);
// Feb 2026 starts on a Sunday: a one-day first week.
assert.deepEqual(monthWeeks(2026, 2)[0], [1]);

const heads = ["Tea", "Coffee", "Petty Cash"];
const base = { year: 2026, month: 12, total: 40000, heads, minAmount: 100, holidays: [25] };
const noSameHeadOnADay = (rows) =>
  new Set(rows.map((r) => `${r.day}|${r.head}`)).size === rows.length;

let repeatDays = 0;
for (let i = 0; i < 300; i += 1) {
  const rows = generateCashReport({ ...base, mode: "random", entries: 20 });
  assert.equal(rows.length, 20);
  assert.equal(sum(rows.map((r) => r.amount)), 40000);
  assert.ok(rows.every((r) => heads.includes(r.head) && r.day !== 25 && r.crdr === "DR"));
  assert.ok(rows.every((r, j) => j === 0 || rows[j - 1].day <= r.day));
  assert.ok(noSameHeadOnADay(rows));
  repeatDays += rows.length - new Set(rows.map((r) => r.day)).size;

  const weekly = generateCashReport({ ...base, total: 40003, mode: "weekly", entries: 3 });
  assert.equal(weekly.length, 15);
  assert.equal(sum(weekly.map((r) => r.amount)), 40003);
  const weeks = monthWeeks(2026, 12);
  for (let w = 1; w <= 5; w += 1) {
    const inWeek = weekly.filter((r) => r.week === w);
    assert.equal(inWeek.length, 3);
    assert.ok(inWeek.every((r) => weeks[w - 1].includes(r.day)));
    // 40003 over 6+7+7+7+4 days; the 3 rupees of rounding go to the last full week.
    assert.equal(sum(inWeek.map((r) => r.amount)), [7742, 9032, 9032, 9036, 5161][w - 1]);
  }
  assert.ok(noSameHeadOnADay(weekly));
}
// Repeats happen, but rarely: about 10% of 20 entries over 30 working days.
assert.ok(repeatDays > 0 && repeatDays / (300 * 20) < 0.2, `repeat rate ${repeatDays / 6000}`);

// More entries than working days: days are shared, heads still differ per day.
const crowded = generateCashReport({ ...base, mode: "weekly", entries: 6, holidays: [] });
assert.ok(noSameHeadOnADay(crowded));

// Feb 2026 week 1 is only Sunday the 1st: it takes 3 entries (one per head), not 5.
const feb = generateCashReport({ ...base, month: 2, holidays: [], mode: "weekly", entries: 5 });
assert.equal(feb.filter((r) => r.week === 1).length, 3);
assert.ok(noSameHeadOnADay(feb));
const weekSum = (rows, w) => sum(rows.filter((r) => r.week === w).map((r) => r.amount));
assert.equal(weekSum(feb, 1), Math.floor(40000 / 28)); // one day out of 28
assert.equal(weekSum(feb, 2), weekSum(feb, 3));

// Six-week month (Aug 2026 starts on a Saturday and ends on a Monday).
const aug = generateCashReport({ ...base, month: 8, holidays: [], mode: "weekly", entries: 2 });
assert.equal(new Set(aug.map((r) => r.week)).size, 6);
assert.equal(sum(aug.map((r) => r.amount)), 40000);

// A one-day edge week that can't pay for every entry gets fewer instead of failing.
const thin = generateCashReport({ ...base, month: 2, total: 5600, holidays: [], mode: "weekly", entries: 3 });
assert.equal(thin.filter((r) => r.week === 1).length, 2);
assert.equal(sum(thin.map((r) => r.amount)), 5600);

assert.throws(() => generateCashReport({ ...base, mode: "random", entries: 500 }), /fit at most/);
assert.throws(() => generateCashReport({ ...base, total: 1000, mode: "random", entries: 20 }), /too small/);
assert.throws(() => generateCashReport({ ...base, heads: [], mode: "random", entries: 5 }));

// Head limits: no head totals more than its limit, in either mode, even when the limits are tight.
const headTotal = (rows, h) => sum(rows.filter((r) => r.head === h).map((r) => r.amount));
for (let i = 0; i < 200; i += 1) {
  for (const mode of ["random", "weekly"]) {
    const limits = { Tea: 5000, Coffee: 20000 };
    const rows = generateCashReport({ ...base, mode, entries: mode === "random" ? 20 : 4, limits });
    assert.equal(sum(rows.map((r) => r.amount)), 40000);
    assert.ok(headTotal(rows, "Tea") <= 5000 && headTotal(rows, "Coffee") <= 20000);
    assert.ok(rows.every((r) => r.amount >= 100) && noSameHeadOnADay(rows));
  }
  const exact = generateCashReport({
    ...base, mode: "random", entries: 20, limits: { Tea: 10000, Coffee: 10000, "Petty Cash": 20000 },
  });
  assert.deepEqual(heads.map((h) => headTotal(exact, h)), [10000, 10000, 20000]);
}
// A limit below the per-entry minimum means the head is never used.
const noTea = generateCashReport({ ...base, mode: "random", entries: 10, limits: { Tea: 50 } });
assert.ok(noTea.every((r) => r.head !== "Tea"));
assert.throws(
  () => generateCashReport({ ...base, mode: "random", entries: 5, limits: { Tea: 100, Coffee: 100, "Petty Cash": 100 } }),
  /at most ₹300/,
);
assert.throws(
  () => generateCashReport({ ...base, mode: "random", entries: 1, limits: { Tea: 20000, Coffee: 20000, "Petty Cash": 20000 } }),
  /Couldn't fit/,
);

console.log("cashReport tests passed");
