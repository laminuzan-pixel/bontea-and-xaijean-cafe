import { reportRange, type RangePreset } from "@/modules/reports";

export type SearchParams = Record<string, string | string[] | undefined>;
export const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : undefined);

const PRESETS: RangePreset[] = ["today", "7", "30", "custom"];

/** The report range from ?range=today|7|30|custom&from&to. A bad custom range falls back to today, flagged. */
export function readRange(sp: SearchParams, now = new Date()) {
  const preset = PRESETS.find((p) => p === one(sp.range)) ?? "today";
  const from = one(sp.from) ?? "";
  const to = one(sp.to) ?? "";
  const range = reportRange(preset, now, from, to);
  return { preset, from, to, range: range ?? reportRange("today", now)!, invalid: range === null };
}

/** The same range as query-string pairs, for links (CSV export, Orders, pagination). */
export const rangeQuery = (r: ReturnType<typeof readRange>): Record<string, string> =>
  r.preset === "custom" && !r.invalid ? { range: "custom", from: r.from, to: r.to } : { range: r.invalid ? "today" : r.preset };

const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-PH", { ...o, timeZone: "UTC" });
const short = fmt({ month: "short", day: "numeric" });
const long = fmt({ weekday: "long", month: "short", day: "numeric" });
const weekday = fmt({ weekday: "long" });
/** "2026-11-25" → "Nov 25"; `long` gives "Wednesday, Nov 25"; `weekday` gives "Wednesday". */
export const dayLabel = (date: string, style: "short" | "long" | "weekday" = "short") =>
  ({ short, long, weekday })[style].format(new Date(`${date}T00:00:00Z`));

/** "Nov 19 to Nov 25", or one day. */
export const rangeLabel = (r: { from: string; to: string }) => (r.from === r.to ? dayLabel(r.from) : `${dayLabel(r.from)} to ${dayLabel(r.to)}`);

/** The period a preset compares with: the same weekday last week for today, the days just before for 7 and 30. None for custom. */
export function previousRange(r: ReturnType<typeof readRange>) {
  const preset = r.invalid ? "today" : r.preset;
  const back = preset === "today" ? 7 : preset === "7" ? 7 : preset === "30" ? 30 : 0;
  return back ? { from: addDays(r.range.from, -back), to: addDays(r.range.to, -back) } : null;
}
