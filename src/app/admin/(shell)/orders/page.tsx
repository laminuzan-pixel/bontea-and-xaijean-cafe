import { EmptyState, Notice, StatusBadge } from "@/app/bontea/ds";
import { db } from "@/db/client";
import { order } from "@/db/schema";
import { requireOwner } from "@/lib/auth";
import { formatPeso } from "@/lib/money";
import { strings } from "@/lib/strings";
import { clock12, manilaClock } from "@/lib/time";
import { MAX_ORDER_EXPORT_DAYS, orderList, orderStatusCounts, rangeDays } from "@/modules/reports";
import { I, Ic } from "../icons";
import { CustomRange, RangePicker } from "../RangePicker";
import { dayLabel, one, rangeLabel, rangeQuery, readRange, type SearchParams } from "../../reportParams";
import { readOrderFilters } from "./filters";
import { FilterSelect } from "./FilterSelect";

const o = strings.admin.ordersPage;
const l = strings.admin.ordersList;
const r = strings.admin.reports;
const s = strings.admin.salesHome;
const PAGE = 100;

/** Every Order with filters (story 100; canvas Admin › Orders). */
export default async function OrdersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireOwner();
  const sp = await searchParams;
  const range = readRange(sp);
  const filters = readOrderFilters(sp);
  const page = Math.max(0, Math.floor(Number(one(sp.page) ?? 0)) || 0);
  const [rows, counts] = await Promise.all([
    orderList(db, { ...filters, range: range.range, limit: PAGE + 1, offset: page * PAGE }),
    orderStatusCounts(db, { range: range.range, channel: filters.channel, paymentStatus: filters.paymentStatus }),
  ]);
  const all = Object.values(counts).reduce((t, n) => t + n, 0);
  const total = filters.status ? (counts[filters.status] ?? 0) : all;
  const shown = rows.slice(0, PAGE);
  const query = (extra: Record<string, string | undefined>) => {
    const q = new URLSearchParams(rangeQuery(range));
    for (const [k, v] of Object.entries({ ...filters, ...extra })) if (v) q.set(k, v);
    return q.toString();
  };
  const href = (extra: Record<string, string | undefined>) => `/admin/orders?${query(extra)}`;
  const isToday = range.invalid || range.preset === "today";
  const multiDay = range.range.from !== range.range.to;
  const when = (d: Date, date: string) => (multiDay ? `${dayLabel(date)}, ` : "") + clock12(manilaClock(d).time);
  const select = (name: "channel" | "paymentStatus", label: string, values: readonly string[], labels: Record<string, string>) => (
    <label className="ad-select">
      <span>{label}</span>
      <FilterSelect name={name} defaultValue={filters[name] ?? ""}>
        <option value="">{o.any}</option>
        {values.map((v) => (
          <option key={v} value={v}>
            {labels[v] ?? v}
          </option>
        ))}
      </FilterSelect>
    </label>
  );

  return (
    <div className="ad-orders">
      <div className="ad-head">
        <div className="ad-head-txt">
          <h1 className="ad-title">{o.title}</h1>
          <p className="ad-sub">{l.sub(isToday ? l.today(dayLabel(range.range.from)) : rangeLabel(range.range), shown.length, total)}</p>
        </div>
        <div className="ad-head-tools">
          <RangePicker range={range} path="/admin/orders" keep={filters} />
          {rangeDays(range.range) > MAX_ORDER_EXPORT_DAYS ? (
            <p className="ad-help ad-help-flush">{o.exportTooLong}</p>
          ) : (
            <a className="bt-btn bt-btn-secondary ad-csv" href={`/admin/reports/export?${query({ report: "orders" })}`} aria-label={r.csv} download>
              <Ic d={I.download} size={20} />
              <span>{r.csv}</span>
            </a>
          )}
        </div>
      </div>
      <CustomRange range={range} path="/admin/orders" keep={filters} />
      {range.invalid && (
        <div className="ad-wide-note">
          <Notice tone="warning">{r.badRange}</Notice>
        </div>
      )}

      <div className="ad-filters">
        <nav className="ad-chips" aria-label={o.status}>
          {([undefined, ...order.status.enumValues] as const).map((st) => (
            <a key={st ?? "all"} className="ad-cat" href={href({ status: st })} aria-current={filters.status === st ? "page" : undefined}>
              <span className="ad-cat-name">{st ? strings.orderStatus[st] : l.all}</span>
              <span className="ad-cat-n">{st ? (counts[st] ?? 0) : all}</span>
            </a>
          ))}
        </nav>
        <form className="ad-selects" action="/admin/orders">
          {Object.entries(rangeQuery(range)).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          {filters.status && <input type="hidden" name="status" value={filters.status} />}
          {select("channel", o.channel, order.channel.enumValues, { kiosk: r.kiosk, counter: r.counter })}
          {select("paymentStatus", o.paymentStatus, order.paymentStatus.enumValues, { paid: o.paid, unpaid: o.unpaid })}
          <noscript>
            <button type="submit" className="bt-btn bt-btn-secondary">
              {o.filter}
            </button>
          </noscript>
        </form>
      </div>

      {shown.length === 0 ? (
        <div className="ad-card">
          <EmptyState title={o.none} body={l.noneBody} />
          <div className="ad-center">
            <a className="bt-btn bt-btn-secondary" href={`/admin/orders?${new URLSearchParams(rangeQuery(range))}`}>
              {l.clear}
            </a>
          </div>
        </div>
      ) : (
        <>
          <div className="ad-card ad-olist">
            <div role="table" className="ad-table ad-otable" aria-label={o.title}>
              <div className="ad-tr ad-ohead" role="row">
                <span role="columnheader" className="ad-th">
                  {r.order}
                </span>
                <span role="columnheader" className="ad-th ad-oc-time">
                  {o.time}
                </span>
                <span role="columnheader" className="ad-th ad-oc-ch">
                  {o.channel}
                </span>
                <span role="columnheader" className="ad-th ad-oc-who">
                  {o.customer}
                </span>
                <span role="columnheader" className="ad-th ad-oc-pay">
                  {o.payment}
                </span>
                <span role="columnheader" className="ad-th ad-num">
                  {r.total}
                </span>
                <span role="columnheader" className="ad-th ad-oc-st">
                  {o.status}
                </span>
              </div>
              {shown.map((x) => {
                const ch = x.channel === "kiosk" ? s.kiosk : s.counter;
                const who = x.customerName || l.walkIn;
                const at = when(x.placedAt, x.orderDate);
                const paid = x.paymentStatus === "paid";
                return (
                  <div key={x.id} className="ad-tr ad-orow" role="row">
                    <span role="cell" className="ad-td">
                      <a className="ad-ono" href={`/admin/orders/${x.id}`}>
                        <strong>{strings.orderNumber(x.orderNumber)}</strong>
                        <span className="ad-ono-sub">{[at, ch, who].join(" · ")}</span>
                      </a>
                    </span>
                    <span role="cell" className="ad-td ad-oc-time">
                      {at}
                    </span>
                    <span role="cell" className="ad-td ad-oc-ch">
                      {ch}
                    </span>
                    <span role="cell" className="ad-td ad-oc-who">
                      {who}
                    </span>
                    <span role="cell" className="ad-td ad-oc-pay">
                      <span className="ad-paycell">
                        {x.paymentMethod === "cash" ? r.cash : r.qr}
                        <span className={`ad-chip ${paid ? "ad-chip-sent" : "ad-chip-off"}`}>{paid ? o.paid : o.unpaid}</span>
                      </span>
                    </span>
                    <span role="cell" className="ad-td ad-num">
                      <strong>{formatPeso(x.total)}</strong>
                    </span>
                    <span role="cell" className="ad-td ad-oc-st">
                      <StatusBadge status={x.status} label={strings.orderStatus[x.status]} />
                      {x.refundStatus === "due" && <span className="ad-chip ad-chip-due">{l.refundDue}</span>}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="ad-pager">
            {page > 0 ? (
              <a className="bt-btn bt-btn-secondary" href={href({ page: String(page - 1) })}>
                {o.newer}
              </a>
            ) : (
              <button type="button" className="bt-btn bt-btn-secondary" disabled>
                {o.newer}
              </button>
            )}
            {rows.length > PAGE ? (
              <a className="bt-btn bt-btn-secondary" href={href({ page: String(page + 1) })}>
                {o.older}
              </a>
            ) : (
              <button type="button" className="bt-btn bt-btn-secondary" disabled>
                {o.older}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
