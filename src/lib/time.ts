// "Today" for Order numbers, Opening hours and reports is Asia/Manila.
const manilaDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" });
const MANILA_OFFSET_MS = 8 * 60 * 60_000; // UTC+8, no daylight saving

/** Manila calendar date as YYYY-MM-DD. */
export const manilaDate = (now: Date) => manilaDay.format(now);

/** Manila weekday (0 = Sunday … 6 = Saturday) and wall-clock time as HH:MM. */
export function manilaClock(now: Date): { weekday: number; time: string } {
  const local = new Date(now.getTime() + MANILA_OFFSET_MS);
  return { weekday: local.getUTCDay(), time: local.toISOString().slice(11, 16) };
}

/** "13:05" → "1:05 PM", for Customer-facing copy. */
export function clock12(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
