import { mutateCollection, readCollection } from "../storage/fileStore.js";

// Google's public "Holidays in India" calendar. Entries marked "Public holiday" are the
// gazetted ones; "Observance" entries are skipped.
const CALENDAR_URL =
  "https://calendar.google.com/calendar/ical/en.indian%23holiday%40group.v.calendar.google.com/public/basic.ics";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const COLLECTION_KEY = "holidayCalendar";

// Returns { "2026": [{ date: "2026-01-26", name: "Republic Day" }, ...], ... }
export const parseIndianHolidays = (ics) => {
  const byYear = {};
  const unfolded = ics.replace(/\r?\n[ \t]/g, "");
  for (const block of unfolded.split("BEGIN:VEVENT").slice(1)) {
    const date = block.match(/DTSTART;VALUE=DATE:(\d{4})(\d{2})(\d{2})/);
    const name = block.match(/\nSUMMARY:(.*)/)?.[1]?.trim();
    const kind = block.match(/\nDESCRIPTION:(.*)/)?.[1] || "";
    if (!date || !name || !kind.startsWith("Public holiday")) continue;
    const [, y, m, d] = date;
    (byYear[y] ||= []).push({ date: `${y}-${m}-${d}`, name: name.replace(/\\,/g, ",") });
  }
  for (const list of Object.values(byYear)) list.sort((a, b) => a.date.localeCompare(b.date));
  return byYear;
};

const refresh = async () => {
  const response = await fetch(CALENDAR_URL, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Holiday calendar returned ${response.status}`);
  const byYear = parseIndianHolidays(await response.text());
  const fetchedAt = new Date().toISOString();
  await mutateCollection(COLLECTION_KEY, () => ({
    nextData: Object.entries(byYear).map(([year, items]) => ({ _id: year, year, items, fetchedAt })),
    result: null,
  }));
};

export const getHolidays = async (req, res) => {
  const year = String(req.query.year || "");
  if (!/^\d{4}$/.test(year)) return res.status(400).json({ message: "year is required" });

  const findYear = async () => (await readCollection(COLLECTION_KEY)).find((y) => y._id === year);
  let cached = await findYear();
  let offline = false;
  if (!cached || Date.now() - Date.parse(cached.fetchedAt) > MAX_AGE_MS) {
    try {
      await refresh();
      cached = await findYear();
    } catch (error) {
      console.error("Holiday calendar fetch failed:", error.message);
      offline = true;
    }
  }
  return res.json({ items: cached?.items || [], fetchedAt: cached?.fetchedAt || null, offline });
};
