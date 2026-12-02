import { strings } from "@/lib/strings";
import type { readRange } from "../reportParams";

const r = strings.admin.reports;
type Range = ReturnType<typeof readRange>;
type Keep = Record<string, string | undefined>;
const kept = (keep: Keep) => Object.entries(keep).filter((e): e is [string, string] => !!e[1]);

/** Today / 7 days / 30 days / Custom as links (plain GET, no client code). Custom opens the From–To card. `keep` carries other filters. */
export function RangePicker({ range, path, keep = {} }: { range: Range; path: string; keep?: Keep }) {
  const current = range.preset === "custom" ? "custom" : range.invalid ? "today" : range.preset;
  const href = (p: string) =>
    `${path}?${new URLSearchParams([["range", p], ...(p === "custom" ? [["from", range.range.from], ["to", range.range.to]] : []), ...kept(keep)])}`;
  return (
    <nav className="ad-seg" aria-label={r.rangeGroup}>
      {(["today", "7", "30", "custom"] as const).map((p) => (
        <a key={p} href={href(p)} aria-current={current === p ? "page" : undefined}>
          {r.ranges[p]}
        </a>
      ))}
    </nav>
  );
}

/** The From–To card under the header while Custom is picked; a bad range keeps what was typed. */
export function CustomRange({ range, path, keep = {} }: { range: Range; path: string; keep?: Keep }) {
  if (range.preset !== "custom") return null;
  return (
    <form action={path} className="ad-card ad-custom" aria-label={r.ranges.custom}>
      <input type="hidden" name="range" value="custom" />
      {kept(keep).map(([k, v]) => (
        <input key={k} type="hidden" name={k} value={v} />
      ))}
      <label className="ad-date">
        <span>{r.from}</span>
        <input type="date" name="from" defaultValue={range.invalid ? range.from : range.range.from} required />
      </label>
      <label className="ad-date">
        <span>{r.to}</span>
        <input type="date" name="to" defaultValue={range.invalid ? range.to : range.range.to} required />
      </label>
      <button type="submit" className="bt-btn bt-btn-primary">
        {r.show}
      </button>
    </form>
  );
}
