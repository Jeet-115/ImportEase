// Random cash report generation. Amounts are whole rupees; entries are always DR.

const REPEAT_DAY_CHANCE = 0.1; // how often an entry lands on a day that already has one

const randInt = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));
const pick = (rng, items) => items[randInt(rng, 0, items.length - 1)];

// Splits `total` into `n` random whole parts, each at least `min`.
// Exponential weights give a uniform (Dirichlet) split, so no part is favoured.
export const splitAmount = (total, n, min, rng = Math.random) => {
  const spare = total - n * min;
  if (n < 1 || spare < 0) throw new Error("Amount is too small for that many entries.");
  const weights = Array.from({ length: n }, () => -Math.log(1 - rng()));
  const sum = weights.reduce((a, b) => a + b, 0);
  const parts = weights.map((w) => min + Math.floor((spare * w) / sum));
  let left = total - parts.reduce((a, b) => a + b, 0);
  while (left > 0) {
    parts[randInt(rng, 0, n - 1)] += 1;
    left -= 1;
  }
  return parts;
};

const daysInMonth = (year, month) => new Date(year, month, 0).getDate(); // month is 1-12

// Monday-to-Sunday weeks of the month, clipped to the month: [[1,2,...], [3..9], ...].
export const monthWeeks = (year, month) => {
  const weeks = [];
  for (let day = 1; day <= daysInMonth(year, month); day += 1) {
    if (day === 1 || new Date(year, month - 1, day).getDay() === 1) weeks.push([]);
    weeks.at(-1).push(day);
  }
  return weeks;
};

const pad = (n) => String(n).padStart(2, "0");

// Places `count` entries on `days`: mostly one per day, sometimes a second entry on a used day,
// never the same head twice on one day.
const placeEntries = (count, days, heads, rng) => {
  const used = new Map(); // day -> Set of heads
  const placed = [];
  for (let i = 0; i < count; i += 1) {
    const fresh = days.filter((d) => !used.has(d));
    const reusable = days.filter((d) => used.has(d) && used.get(d).size < heads.length);
    const day =
      fresh.length && (!reusable.length || rng() >= REPEAT_DAY_CHANCE) ? pick(rng, fresh) : pick(rng, reusable);
    const taken = used.get(day) || new Set();
    const head = pick(rng, heads.filter((h) => !taken.has(h)));
    taken.add(head);
    used.set(day, taken);
    placed.push({ day, head });
  }
  return placed;
};

/**
 * mode "random": `entries` entries over the whole month.
 * mode "weekly": `total` divided across the Monday-Sunday weeks (4 to 6 of them) in proportion to
 * how many days of the month each has, so full weeks are equal; `entries` per week.
 * `holidays` are day numbers (1-31) that get no entries.
 */
export const generateCashReport = ({
  year,
  month,
  mode,
  total,
  heads,
  entries,
  minAmount = 1,
  holidays = [],
  rng = Math.random,
}) => {
  if (!heads?.length) throw new Error("Pick a preset with at least one cash head.");
  if (!(total > 0) || !Number.isInteger(total)) throw new Error("Enter a whole amount above zero.");
  if (!Number.isInteger(entries) || entries < 1) throw new Error("Number of entries must be 1 or more.");
  if (!(minAmount >= 1)) throw new Error("Minimum amount must be at least 1.");

  const off = new Set(holidays);
  const allDays = Array.from({ length: daysInMonth(year, month) }, (_, i) => i + 1);
  const periods = (mode === "weekly" ? monthWeeks(year, month) : [allDays])
    .map((all) => ({ length: all.length, days: all.filter((d) => !off.has(d)) }))
    .filter((p) => p.days.length);
  if (!periods.length) throw new Error("Every day of this month is marked as a holiday.");

  const weight = periods.reduce((sum, p) => sum + p.length, 0);
  const shares = periods.map((p) => Math.floor((total * p.length) / weight));
  // Rounding leftover goes to the last of the longest periods.
  const longest = Math.max(...periods.map((p) => p.length));
  shares[periods.findLastIndex((p) => p.length === longest)] += total - shares.reduce((a, b) => a + b, 0);
  const label = mode === "weekly" ? "week" : "month";

  return periods
    .flatMap(({ days, length }, i) => {
      const periodTotal = shares[i];
      const capacity = days.length * heads.length; // one entry per head per day
      if (mode !== "weekly" && entries > capacity) {
        throw new Error(
          `This month has ${days.length} working day(s), which fit at most ${capacity} entries with this preset.`,
        );
      }
      // A short week at the month's edge (say, only a Sunday) takes as many as it can hold and pay for.
      const affordable = mode === "weekly" && length < 7 ? Math.max(1, Math.floor(periodTotal / minAmount)) : entries;
      const count = Math.min(entries, capacity, affordable);
      if (count * minAmount > periodTotal) {
        throw new Error(
          `₹${periodTotal} per ${label} is too small for ${count} entries of at least ₹${minAmount}.`,
        );
      }
      const amounts = splitAmount(periodTotal, count, minAmount, rng);
      return placeEntries(count, days, heads, rng).map(({ day, head }, j) => ({
        date: `${pad(day)}-${pad(month)}-${year}`,
        day,
        head,
        amount: amounts[j],
        crdr: "DR",
        ...(mode === "weekly" ? { week: i + 1 } : {}),
      }));
    })
    .sort((a, b) => a.day - b.day);
};
