import { DrinkPhoto } from "@/app/DrinkPhoto";
import { Notice } from "@/app/bontea/ds";
import { backdropFor } from "@/app/bontea/menuArt";
import { db } from "@/db/client";
import { requireOwner } from "@/lib/auth";
import { formatPeso } from "@/lib/money";
import { strings } from "@/lib/strings";
import { clock12, manilaClock, manilaDate } from "@/lib/time";
import * as reports from "@/modules/reports";
import { shopOnce } from "@/lib/shop";
import { objectStorage } from "@/storage/s3";
import { dayLabel, previousRange, rangeLabel, rangeQuery, readRange, type SearchParams } from "../reportParams";
import { I, Ic } from "./icons";
import { CustomRange, RangePicker } from "./RangePicker";
import { CsvButton, HoursCard, type HourBar } from "./SalesParts";

const r = strings.admin.reports;
const s = strings.admin.salesHome;
const hourLabel = (h: number) => clock12(`${String(h).padStart(2, "0")}:00`).replace(":00 ", " ");
const shortClock = (hhmm: string) => clock12(hhmm).replace(":00 ", " ");
const time = (d: Date) => clock12(manilaClock(d).time);
const pct = (a: number, total: number) => (total ? Math.round((100 * a) / total) : 0);
const f2 = (n: number) => +n.toFixed(2);
const CSV = ["kpis", "hours", "channels", "payments", "drinks", "staff", "shifts", "seniorPwd", "refunds"] as const;

/** Sales, the Admin home (stories 89–99; canvas Admin › Sales): today first, then what needs the Owner, then the reports. */
export default async function Sales({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireOwner();
  const now = new Date();
  const range = readRange(await searchParams, now);
  const rg = range.range;
  const isToday = range.invalid || range.preset === "today";
  const prev = previousRange(range);
  const [k, hours, channels, payments, drinks, refunds, byStaff, shifts, shop, needs, before] = await Promise.all([
    reports.kpis(db, rg),
    reports.salesByHour(db, rg),
    reports.salesByChannel(db, rg),
    reports.salesByPayment(db, rg),
    reports.topDrinks(db, rg, 5),
    reports.refunds(db, rg),
    reports.salesByStaff(db, rg),
    reports.shiftSummaries(db, rg),
    shopOnce(),
    isToday ? reports.needsYou(db) : null,
    prev ? reports.kpis(db, prev) : null,
  ]);
  const any = k.orders > 0;
  const clock = manilaClock(now);

  // Header and greeting
  const hoursToday = shop.hours[clock.weekday];
  const sub = isToday
    ? s.todaySub(dayLabel(rg.from, "long"), hoursToday ? s.openHours(shortClock(hoursToday.opens), shortClock(hoursToday.closes)) : s.closedToday)
    : rangeLabel(rg);
  const heroLabel = isToday ? s.hero.today : range.preset === "custom" ? s.heroCustom(dayLabel(rg.from), dayLabel(rg.to)) : s.hero[range.preset];
  const up = !before || k.grossSales >= before.grossSales;
  const delta =
    before && before.grossSales > 0
      ? s.vs(Math.round((Math.abs(k.grossSales - before.grossSales) * 100) / before.grossSales), up, isToday ? s.than.today(dayLabel(rg.from, "weekday")) : s.than[range.preset as "7" | "30"])
      : null;

  // Needs you (today only): each card goes where the Owner acts on it
  const needCards: { cls: string; icon: string; title: string; body: string; act: string; href: string }[] = [];
  if (needs?.refundsDue.length) {
    const due = needs.refundsDue;
    const amount = formatPeso(due.reduce((t, x) => t + x.total, 0));
    const first = strings.orderNumber(due[0].orderNumber);
    needCards.push({
      cls: "is-danger",
      icon: I.refund,
      title: due.length === 1 ? s.refundDue(amount) : s.refundsDue(due.length, amount),
      body: due.length === 1 ? s.refundBody(first) : s.refundsBody(due.map((x) => strings.orderNumber(x.orderNumber)).join(", ")),
      act: s.openOrder(first),
      href: `/admin/orders/${due[0].id}`,
    });
  }
  if (needs?.soldOut.length) {
    needCards.push({ cls: "is-honey", icon: I.soldout, title: s.soldOut(needs.soldOut.length), body: needs.soldOut.join(", "), act: s.openMenu, href: "/admin/menu" });
  }
  const off = isToday ? shifts.filter((x) => x.difference !== 0) : [];
  if (off.length) {
    const [one] = off;
    needCards.push({
      cls: "is-sky",
      icon: I.cash,
      title: off.length === 1 ? s.shiftOff(one.staffName, formatPeso(Math.abs(one.difference)), one.difference < 0) : s.shiftsOff(off.length),
      body: off.length === 1 ? s.shiftBody(one.deviceLabel, one.endedAt ? time(one.endedAt) : "—") : off.map((x) => x.staffName).join(", "),
      act: s.seeShifts,
      href: "#ad-shift-h",
    });
  }

  // Sales by hour: the shop's opening hours, widened to any hour with a sale
  const open = shop.hours.filter((h) => h !== null);
  const lo = Math.min(...open.map((h) => Number(h.opens.slice(0, 2))), ...hours.map((h) => h.hour));
  const hi = Math.max(...open.map((h) => Math.max(Number(h.opens.slice(0, 2)), Number(h.closes.slice(0, 2)) - (h.closes.endsWith(":00") ? 1 : 0))), ...hours.map((h) => h.hour));
  const byHour = Number.isFinite(lo) && hi >= lo ? Array.from({ length: hi - lo + 1 }, (_, i) => hours.find((x) => x.hour === lo + i) ?? { hour: lo + i, orders: 0, sales: 0 }) : [];
  const max = Math.max(0, ...byHour.map((h) => h.sales));
  const top = Math.max(50_000, Math.ceil(max / 50_000) * 50_000); // ₱500 steps
  const peak = byHour.reduce((a, b) => (b.sales > a.sales ? b : a), byHour[0]);
  const slot = 600 / Math.max(1, byHour.length);
  const bw = slot * 0.44;
  const bars: HourBar[] = byHour.map((h, i) => {
    const ht = Math.max(2, (h.sales / top) * 180);
    const x = f2(i * slot + (slot - bw) / 2);
    const y = f2(190 - ht);
    const rr = f2(Math.min(4, ht / 2));
    const w = f2(bw);
    const label = r.hourBar(hourLabel(h.hour), formatPeso(h.sales), h.orders);
    return {
      hour: hourLabel(h.hour),
      value: formatPeso(h.sales),
      orders: h.orders,
      tip: label,
      hx: f2(i * slot),
      d: `M${x} 190V${f2(y + rr)}Q${x} ${y} ${f2(x + rr)} ${y}H${f2(x + w - rr)}Q${f2(x + w)} ${y} ${f2(x + w)} ${f2(y + rr)}V190Z`,
    };
  });

  // Mixes, people, shifts
  const placedOn = (channel: (typeof channels)[number]["channel"]) => channels.find((c) => c.channel === channel)?.orders ?? 0;
  const kiosk = placedOn("kiosk");
  const tablet = placedOn("kiosk_tablet");
  const cash = payments.find((p) => p.method === "cash")?.orders ?? 0;
  const qr = payments.find((p) => p.method === "qr_transfer")?.orders ?? 0;
  /** One bar split into parts, left to right. `key` picks the part's color (admin.css). */
  const mix = (title: string, parts: { key: "a" | "b" | "c"; label: string; n: number }[]) => {
    const t = parts.reduce((sum, p) => sum + p.n, 0);
    const last = parts.length - 1;
    let from = 0;
    let left = 100; // the last part takes what's left, so the percentages add up
    return {
      title,
      parts: parts.map((p, i) => {
        const wide = t ? (100 * p.n) / t : 0;
        const x = from + (i > 0 ? 0.6 : 0); // a gap between parts
        from += wide;
        const share = i === last ? Math.max(0, left) : pct(p.n, t);
        left -= share;
        return { ...p, share, x: f2(x), w: f2(Math.max(0, from - (i < last ? 0.6 : 0) - x)) };
      }),
    };
  };
  const mixes = [
    mix(s.channel, [
      { key: "a", label: strings.channels.kiosk, n: kiosk },
      ...(tablet ? [{ key: "c" as const, label: strings.channels.kiosk_tablet, n: tablet }] : []), // not every shop has one
      { key: "b", label: strings.channels.counter, n: placedOn("counter") },
    ]),
    mix(s.payment, [
      { key: "a", label: r.cash, n: cash },
      { key: "b", label: r.qr, n: qr },
    ]),
  ];
  const topCups = Math.max(1, ...drinks.map((d) => d.cups));
  const multiDay = rg.from !== rg.to;
  const csv = CSV.map((report) => ({ label: s.csvReports[report], href: `/admin/reports/export?${new URLSearchParams({ ...rangeQuery(range), report })}` }));

  return (
    <div className="ad-sales">
      <div className="ad-head">
        <div className="ad-head-txt">
          <h1 className="ad-title">{r.title}</h1>
          <p className="ad-sub">{sub}</p>
        </div>
        <div className="ad-head-tools">
          <RangePicker range={range} path="/admin" />
          <CsvButton links={csv} />
        </div>
      </div>

      <CustomRange range={range} path="/admin" />
      {range.invalid && (
        <div className="ad-wide-note">
          <Notice tone="warning">{r.badRange}</Notice>
        </div>
      )}

      <section className="ad-hello" aria-label={s.atAGlance}>
        <div className="ad-hello-txt">
          <p className="ad-hello-hi">{s.greeting(Number(clock.time.slice(0, 2)))}</p>
          <p className="ad-hero">
            <span className="ad-hero-n">{formatPeso(k.grossSales)}</span>
            <span className="ad-hero-l">{heroLabel}</span>
          </p>
          {delta && (
            <p className={`ad-delta ${up ? "is-up" : "is-down"}`}>
              <Ic d={up ? I.up : I.down} size={20} />
              {delta}
            </p>
          )}
        </div>
        <HelloArt />
      </section>

      {needCards.length > 0 && (
        <section className="ad-needs" aria-labelledby="ad-needs-h">
          <h2 className="ad-h2" id="ad-needs-h">
            {s.needs}
          </h2>
          <div className="ad-needs-row">
            {needCards.map((x) => (
              <div key={x.cls} className={`ad-need ${x.cls}`}>
                <span className="ad-need-ic">
                  <Ic d={x.icon} />
                </span>
                <span className="ad-need-txt">
                  <strong>{x.title}</strong>
                  <span>{x.body}</span>
                </span>
                <a className="ad-link" href={x.href}>
                  {x.act}
                </a>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="ad-kpis" aria-label={s.totals}>
        <Kpi label={r.orders} value={k.orders.toLocaleString("en-PH")} note={s.cups(k.cups)} />
        <Kpi label={r.averageOrder} value={k.orders ? formatPeso(k.averageOrder) : "—"} note={r.netNote(formatPeso(k.netSales))} />
        <Kpi label={r.kioskShare} value={`${pct(kiosk, k.orders)}%`} note={s.kioskOrders(kiosk)} />
      </section>

      <HoursCard
        bars={any ? bars : []}
        slot={f2(slot)}
        peak={peak ? hourLabel(peak.hour) : ""}
        peakValue={peak ? formatPeso(peak.sales) : ""}
        scaleTop={formatPeso(top)}
        label={byHour.length ? r.hourChart(hourLabel(byHour[0].hour), hourLabel(byHour.at(-1)!.hour), hourLabel(peak.hour)) : ""}
      />

      <section className="ad-card ad-top5" aria-labelledby="ad-top-h">
        <h2 className="ad-h2" id="ad-top-h">
          {r.topDrinks}
        </h2>
        {drinks.length === 0 && <p className="ad-help">{r.none}</p>}
        <ol className="ad-rank">
          {drinks.map((d, i) => (
            <li key={d.drinkId} className="ad-rank-row">
              <span className="ad-rank-no">{i + 1}</span>
              <span className={`ad-thumb ad-bd-${backdropFor(d.name)}`}>{d.photoKey && <DrinkPhoto src={objectStorage.publicUrl(d.photoKey)} sizes="40px" />}</span>
              <span className="ad-rank-main">
                <span className="ad-rank-name">{d.name}</span>
                <svg className="ad-meter" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
                  <rect className="ad-meter-track" x="0" y="0" width="100" height="8" />
                  <rect className="ad-meter-fill" x="0" y="0" width={f2((d.cups / topCups) * 100)} height="8" />
                </svg>
              </span>
              <span className="ad-rank-fig">
                <strong>{s.cups(d.cups)}</strong>
                <span>{formatPeso(d.revenue)}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      {any && (
        <>
          <section className="ad-card ad-mix" aria-labelledby="ad-mix-h">
            <h2 className="ad-h2" id="ad-mix-h">
              {s.mix}
            </h2>
            {mixes.map((m) => (
              <div key={m.title} className="ad-mixrow">
                <p className="ad-mix-t">{m.title}</p>
                <svg className="ad-split" viewBox="0 0 100 28" preserveAspectRatio="none" role="img" aria-label={s.mixLabel(m.parts)}>
                  {m.parts.map((p) => (
                    <rect key={p.key} className={`ad-split-${p.key}`} x={p.x} y="0" width={p.w} height="28" />
                  ))}
                </svg>
                <ul className="ad-legend">
                  {m.parts.map((p) => (
                    <li key={p.key}>
                      <span className={`ad-key ad-key-${p.key}`} aria-hidden="true" />
                      {p.label} <strong>{p.share}%</strong> <span className="k-muted">{s.ordersCount(p.n)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>

          <section className="ad-card ad-people" aria-labelledby="ad-staff-h">
            <div className="ad-card-head">
              <h2 className="ad-h2" id="ad-staff-h">
                {r.byStaff}
              </h2>
            </div>
            <p className="ad-help">{r.byStaffNote}</p>
            {byStaff.length === 0 ? (
              <p className="ad-help">{r.none}</p>
            ) : (
              <div role="table" className="ad-table" aria-labelledby="ad-staff-h">
                <div className="ad-tr" role="row">
                  <span role="columnheader" className="ad-th">
                    {r.staff}
                  </span>
                  <span role="columnheader" className="ad-th ad-num">
                    {r.orders}
                  </span>
                  <span role="columnheader" className="ad-th ad-num">
                    {r.sales}
                  </span>
                </div>
                {byStaff.map((x) => (
                  <div key={x.staffName} className="ad-tr" role="row">
                    <span role="cell" className="ad-td">
                      <span className="ad-person">
                        <span className="ad-avatar ad-avatar-sm" aria-hidden="true">
                          {x.staffName.slice(0, 1)}
                        </span>
                        {x.staffName}
                      </span>
                    </span>
                    <span role="cell" className="ad-td ad-num">
                      {x.orders}
                    </span>
                    <span role="cell" className="ad-td ad-num">
                      {formatPeso(x.sales)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      <section className="ad-card ad-shifts" aria-labelledby="ad-shift-h">
        <h2 className="ad-h2" id="ad-shift-h" tabIndex={-1}>
          {r.shifts}
        </h2>
        {shifts.length === 0 ? (
          <p className="ad-help">{r.none}</p>
        ) : (
          <div className="ad-scroll">
            <div role="table" className="ad-table" aria-labelledby="ad-shift-h">
              <div className="ad-tr" role="row">
                {[r.staff, r.device, s.shift].map((h) => (
                  <span key={h} role="columnheader" className="ad-th">
                    {h}
                  </span>
                ))}
                {[r.expected, r.counted, r.difference].map((h) => (
                  <span key={h} role="columnheader" className="ad-th ad-num">
                    {h}
                  </span>
                ))}
              </div>
              {shifts.map((x) => {
                const diff = Math.abs(x.difference);
                return (
                  <div key={x.id} className="ad-tr" role="row">
                    <span role="cell" className="ad-td">
                      {x.staffName}
                    </span>
                    <span role="cell" className="ad-td">
                      {x.deviceLabel}
                    </span>
                    <span role="cell" className="ad-td">
                      {multiDay && `${dayLabel(manilaDate(x.startedAt))}, `}
                      {s.shiftTime(time(x.startedAt), x.endedAt ? time(x.endedAt) : "—")}
                    </span>
                    <span role="cell" className="ad-td ad-num">
                      {formatPeso(x.expectedCash)}
                    </span>
                    <span role="cell" className="ad-td ad-num">
                      {formatPeso(x.countedCash)}
                    </span>
                    <span role="cell" className="ad-td ad-num">
                      <span className={`ad-diff ${x.difference < 0 ? "is-short" : x.difference === 0 ? "is-exact" : ""}`}>
                        {x.difference < 0 ? s.short(formatPeso(diff)) : x.difference > 0 ? s.over(formatPeso(diff)) : s.exact}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {(any || refunds.length > 0) && (
        <section className="ad-card ad-money" aria-labelledby="ad-money-h">
          <h2 className="ad-h2" id="ad-money-h">
            {s.money}
          </h2>
          <dl className="ad-dl">
            <div>
              <dt>{r.seniorPwd}</dt>
              <dd>{formatPeso(k.discounts)}</dd>
            </div>
            <div>
              <dt>{s.netSales}</dt>
              <dd>{formatPeso(k.netSales)}</dd>
            </div>
          </dl>
          <p className="ad-help">{s.refundsHelp}</p>
          <ul className="ad-refunds">
            {refunds.map((x) => (
              <li key={x.id}>
                <span>
                  <strong>{strings.orderNumber(x.orderNumber)}</strong> {x.cancelReason}
                </span>
                <span className="ad-refund-r">
                  <span className="ad-num">{formatPeso(x.total)}</span>
                  {x.refundStatus && <span className={`ad-chip ${x.refundStatus === "due" ? "ad-chip-due" : "ad-chip-sent"}`}>{r.refundStatus[x.refundStatus]}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Kpi({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="ad-kpi">
      <span className="ad-kpi-l">{label}</span>
      <span className="ad-kpi-v">{value}</span>
      <span className="ad-kpi-n">{note}</span>
    </div>
  );
}

function HelloArt() {
  return (
    <svg className="ad-hello-ill" viewBox="0 0 220 150" aria-hidden="true">
      <circle cx="120" cy="80" r="66" fill="#ffffff" opacity=".55" />
      <path d="M40 128h150" stroke="#17331f" strokeWidth="3" strokeLinecap="round" />
      <rect x="56" y="88" width="14" height="40" rx="4" fill="#99c128" />
      <rect x="78" y="70" width="14" height="58" rx="4" fill="#99c128" />
      <rect x="100" y="54" width="14" height="74" rx="4" fill="#1c723f" />
      <path d="M136 60h42l-5 66a4 4 0 0 1-4 4h-24a4 4 0 0 1-4-4Z" fill="#ffffff" stroke="#17331f" strokeWidth="3" strokeLinejoin="round" />
      <path d="M139 92h36l-2.6 34a3 3 0 0 1-3 3H145a3 3 0 0 1-3-3Z" fill="#f0e3cf" />
      <path d="M132 60h50" stroke="#17331f" strokeWidth="3" strokeLinecap="round" />
      <path d="M160 60l8-26" stroke="#1c723f" strokeWidth="4" strokeLinecap="round" />
      <circle cx="150" cy="120" r="4" fill="#17331f" />
      <circle cx="160" cy="114" r="4" fill="#17331f" />
      <circle cx="166" cy="122" r="4" fill="#17331f" />
    </svg>
  );
}
