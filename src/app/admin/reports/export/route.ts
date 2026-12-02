import { db } from "@/db/client";
import { requireOwner } from "@/lib/auth";
import { csvPeso, toCsv } from "@/lib/csv";
import { strings } from "@/lib/strings";
import { manilaClock, manilaDate } from "@/lib/time";
import * as reports from "@/modules/reports";
import { readOrderFilters } from "../../(shell)/orders/filters";
import { readRange } from "../../reportParams";

const r = strings.admin.reports;
const o = strings.admin.ordersPage;
type Csv = [string[], (string | number | null)[][]];
/** Manila wall-clock time for spreadsheets: "2026-11-16 21:04". */
const manila = (d: Date | null) => (d ? `${manilaDate(d)} ${manilaClock(d).time}` : null);

const builders: Record<string, (range: reports.Range, sp: Record<string, string>) => Promise<Csv>> = {
  kpis: async (range) => {
    const k = await reports.kpis(db, range);
    return [
      [r.grossSales, r.discount, r.sales, r.orders, r.cups, r.averageOrder],
      [[csvPeso(k.grossSales), csvPeso(k.discounts), csvPeso(k.netSales), k.orders, k.cups, csvPeso(k.averageOrder)]],
    ];
  },
  hours: async (range) => [[r.hour, r.orders, r.sales], (await reports.salesByHour(db, range)).map((h) => [h.hour, h.orders, csvPeso(h.sales)])],
  channels: async (range) => [[r.channel, r.orders, r.sales], (await reports.salesByChannel(db, range)).map((c) => [c.channel, c.orders, csvPeso(c.sales)])],
  payments: async (range) => [[r.method, r.orders, r.sales], (await reports.salesByPayment(db, range)).map((p) => [p.method, p.orders, csvPeso(p.sales)])],
  drinks: async (range) => [[r.drink, r.cups, r.revenue], (await reports.topDrinks(db, range, 1000)).map((d) => [d.name, d.cups, csvPeso(d.revenue)])],
  seniorPwd: async (range) => [
    [r.date, r.order, r.holder, r.holderId, r.holdersDrinks, r.discount],
    (await reports.seniorPwd(db, range)).map((x) => [x.orderDate, strings.orderNumber(x.orderNumber), x.holderName, x.holderId, csvPeso(x.holdersDrinks), csvPeso(x.discount)]),
  ],
  refunds: async (range) => [
    [r.date, r.order, r.total, r.refundCol, r.reason],
    (await reports.refunds(db, range)).map((x) => [x.orderDate, strings.orderNumber(x.orderNumber), csvPeso(x.total), x.refundStatus, x.cancelReason]),
  ],
  staff: async (range) => [[r.staff, r.orders, r.sales], (await reports.salesByStaff(db, range)).map((x) => [x.staffName, x.orders, csvPeso(x.sales)])],
  shifts: async (range) => [
    [r.staff, r.device, r.started, r.ended, r.expected, r.counted, r.difference],
    (await reports.shiftSummaries(db, range)).map((x) => [
      x.staffName,
      x.deviceLabel,
      manila(x.startedAt),
      manila(x.endedAt),
      csvPeso(x.expectedCash),
      csvPeso(x.countedCash),
      csvPeso(x.difference),
    ]),
  ],
  orders: async (range, sp) => [
    [r.date, r.order, o.time, r.channel, o.status, o.paymentStatus, r.method, o.customer, r.total, r.refundCol],
    (await reports.orderList(db, { ...readOrderFilters(sp), range, limit: 100_000 })).map((x) => [
      x.orderDate,
      strings.orderNumber(x.orderNumber),
      manila(x.placedAt),
      x.channel,
      x.status,
      x.paymentStatus,
      x.paymentMethod,
      x.customerName,
      csvPeso(x.total),
      x.refundStatus,
    ]),
  ],
};

/** CSV export of every report (story 99), same range and filters as the page it was linked from. */
export async function GET(req: Request) {
  await requireOwner();
  const sp = Object.fromEntries(new URL(req.url).searchParams);
  const build = Object.hasOwn(builders, sp.report) ? builders[sp.report] : null;
  if (!build) return new Response("Unknown report", { status: 404 });
  const { range } = readRange(sp);
  if (sp.report === "orders" && reports.rangeDays(range) > reports.MAX_ORDER_EXPORT_DAYS) {
    return new Response(strings.admin.ordersPage.exportTooLong, { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  const [header, rows] = await build(range, sp);
  return new Response("﻿" + toCsv(header, rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${sp.report}-${range.from}-to-${range.to}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
