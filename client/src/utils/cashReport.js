// Random cash report generation. Amounts are whole rupees.

const randInt = (rng, min, max) => min + Math.floor(rng() * (max - min + 1));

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

// Days 1-7, 8-14, 15-21, 22-end.
export const monthWeeks = (year, month) => {
  const last = daysInMonth(year, month);
  return [
    [1, 7],
    [8, 14],
    [15, 21],
    [22, last],
  ];
};

const pad = (n) => String(n).padStart(2, "0");

const buildRows = ({ year, month, total, heads, minRows, maxRows, minAmount, crdr, from, to, rng }) => {
  const maxFit = Math.floor(total / minAmount);
  const count = Math.min(randInt(rng, minRows, maxRows), maxFit);
  return splitAmount(total, count, minAmount, rng).map((amount) => {
    const day = randInt(rng, from, to);
    return {
      date: `${pad(day)}-${pad(month)}-${year}`,
      day,
      head: heads[randInt(rng, 0, heads.length - 1)],
      amount,
      crdr,
    };
  });
};

/**
 * mode "random": `total` spread over the whole month.
 * mode "weekly": `total` divided evenly across the 4 weeks, then split randomly inside each week;
 * minRows/maxRows are then per week.
 */
export const generateCashReport = ({
  year,
  month,
  mode,
  total,
  heads,
  minRows,
  maxRows,
  minAmount = 1,
  crdr = "DR",
  rng = Math.random,
}) => {
  if (!heads?.length) throw new Error("Pick a preset with at least one cash head.");
  if (!(total > 0) || !Number.isInteger(total)) throw new Error("Enter a whole amount above zero.");
  if (!(minRows >= 1) || maxRows < minRows) throw new Error("Entries: min must be 1 or more and max at least min.");
  if (!(minAmount >= 1)) throw new Error("Minimum amount must be at least 1.");

  const base = { year, month, heads, minRows, maxRows, minAmount, crdr, rng };
  let rows;
  if (mode === "weekly") {
    const weeks = monthWeeks(year, month);
    const share = Math.floor(total / weeks.length);
    rows = weeks.flatMap(([from, to], i) => {
      const weekTotal = i === weeks.length - 1 ? total - share * (weeks.length - 1) : share;
      return buildRows({ ...base, total: weekTotal, from, to }).map((r) => ({ ...r, week: i + 1 }));
    });
  } else {
    rows = buildRows({ ...base, total, from: 1, to: daysInMonth(year, month) });
  }
  return rows.sort((a, b) => a.day - b.day);
};
