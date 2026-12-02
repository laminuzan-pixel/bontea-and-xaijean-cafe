// Reports (stories 89–100): aggregate SQL over Orders. A sale = an Order that is Paid and not Cancelled, counted on
// its Manila order date. Cancelled paid Orders (Refunds, cash handed back) are never sales; Refunds are listed apart.
import { and, between, count, desc, eq, isNotNull, ne, sql, type AnyColumn, type SQL } from "drizzle-orm";
import type { Db } from "@/db";
import { drink, order, orderLine, shift, shopDevice, staff } from "@/db/schema";
import { manilaDate } from "@/lib/time";

export type Range = { from: string; to: string }; // Manila dates, inclusive
export type RangePreset = "today" | "7" | "30" | "custom";

const MAX_DAYS = 366;
const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const isDate = (s: string | undefined): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && addDays(s, 0) === s;

/** Today / last 7 days / last 30 days (each ending today, Manila) or a custom range of up to a year. Null if invalid. */
export function reportRange(preset: string, now: Date, from?: string, to?: string): Range | null {
  const today = manilaDate(now);
  if (preset === "7") return { from: addDays(today, -6), to: today };
  if (preset === "30") return { from: addDays(today, -29), to: today };
  if (preset !== "custom") return { from: today, to: today };
  if (!isDate(from) || !isDate(to) || from > to || addDays(from, MAX_DAYS) <= to) return null;
  return { from, to };
}

/** Days in a range, inclusive. */
export const rangeDays = (r: Range) => Math.round((Date.parse(r.to) - Date.parse(r.from)) / 86_400_000) + 1;

/** The Orders CSV is every row, not a summary: a quarter at a time keeps the file inside hosting response limits. */
export const MAX_ORDER_EXPORT_DAYS = 92;

const inRange = (r: Range) => between(order.orderDate, r.from, r.to);
const sold = (r: Range) => and(inRange(r), eq(order.paymentStatus, "paid"), ne(order.status, "cancelled"));
const sum = (x: SQL | AnyColumn) => sql<number>`coalesce(sum(${x}), 0)::int`;
const sales = sum(order.total);
const manilaHour = sql<number>`extract(hour from (${order.placedAt} at time zone 'UTC') + interval '8 hours')::int`;

export async function kpis(db: Db, r: Range) {
  const [[k], [c]] = await Promise.all([
    // Gross is the total before the discount, so it includes the Delivery fee like net does.
    db.select({ grossSales: sum(sql`${order.subtotal} + ${order.deliveryFee}`), discounts: sum(order.discount), netSales: sales, orders: count() }).from(order).where(sold(r)),
    db.select({ cups: sum(orderLine.quantity) }).from(orderLine).innerJoin(order, eq(order.id, orderLine.orderId)).where(sold(r)),
  ]);
  return { ...k, cups: c.cups, averageOrder: k.orders ? Math.round(k.netSales / k.orders) : 0 };
}

export async function salesByHour(db: Db, r: Range) {
  return db.select({ hour: manilaHour, orders: count(), sales }).from(order).where(sold(r)).groupBy(manilaHour).orderBy(manilaHour);
}

export async function salesByChannel(db: Db, r: Range) {
  return db.select({ channel: order.channel, orders: count(), sales }).from(order).where(sold(r)).groupBy(order.channel).orderBy(desc(sales));
}

export async function salesByPayment(db: Db, r: Range) {
  return db
    .select({ method: order.paymentMethod, orders: count(), sales })
    .from(order)
    .where(sold(r))
    .groupBy(order.paymentMethod)
    .orderBy(desc(sales));
}

/** Top Drinks by cups, then revenue (line totals, before Order-level discounts), with the Drink's photo key if it still has one. */
export async function topDrinks(db: Db, r: Range, limit = 10) {
  const cups = sum(orderLine.quantity);
  const revenue = sum(orderLine.lineTotal);
  return db
    .select({ drinkId: orderLine.drinkId, name: sql<string>`max(${orderLine.drinkName})`, photoKey: sql<string | null>`max(${drink.photoKey})`, cups, revenue })
    .from(orderLine)
    .innerJoin(order, eq(order.id, orderLine.orderId))
    .leftJoin(drink, eq(drink.id, orderLine.drinkId))
    .where(sold(r))
    .groupBy(orderLine.drinkId)
    .orderBy(desc(cups), desc(revenue))
    .limit(limit);
}

/** Refunds owed or sent for Paid QR-transfer Orders that were cancelled; never part of sales. */
export async function refunds(db: Db, r: Range) {
  return db
    .select({
      id: order.id,
      orderNumber: order.orderNumber,
      orderDate: order.orderDate,
      total: order.total,
      refundStatus: order.refundStatus,
      cancelReason: order.cancelReason,
    })
    .from(order)
    .where(and(inRange(r), isNotNull(order.refundStatus)))
    .orderBy(order.placedAt);
}

/** Senior/PWD discounts with the recorded holder and ID, and the amount of the holder's own Drinks, for compliance. */
export async function seniorPwd(db: Db, r: Range) {
  return db
    .select({
      id: order.id,
      orderNumber: order.orderNumber,
      orderDate: order.orderDate,
      holderName: order.seniorPwdName,
      holderId: order.seniorPwdId,
      holdersDrinks: sql<number>`(select coalesce(sum(${orderLine.lineTotal}), 0)::int from ${orderLine} where ${orderLine.orderId} = ${order.id} and ${orderLine.seniorPwd})`,
      discount: order.discount,
    })
    .from(order)
    .where(and(sold(r), isNotNull(order.seniorPwdName)))
    .orderBy(order.placedAt);
}

/** Sales credited to the Staff member whose Shift took the payment (Counter ring-ups, cash marked paid, proofs approved). */
export async function salesByStaff(db: Db, r: Range) {
  return db
    .select({ staffName: staff.name, orders: count(), sales })
    .from(order)
    .innerJoin(shift, eq(shift.id, order.paidShiftId))
    .innerJoin(staff, eq(staff.id, shift.staffId))
    .where(sold(r))
    .groupBy(staff.id, staff.name)
    .orderBy(desc(sales));
}

/** End-of-shift summaries for Shifts started in the range (Manila), newest first. */
export async function shiftSummaries(db: Db, r: Range) {
  const startedOn = sql`((${shift.startedAt} at time zone 'UTC') + interval '8 hours')::date`;
  const rows = await db
    .select({
      id: shift.id,
      staffName: staff.name,
      deviceLabel: shopDevice.label,
      startedAt: shift.startedAt,
      endedAt: shift.endedAt,
      expectedCash: shift.expectedCash,
      countedCash: shift.countedCash,
    })
    .from(shift)
    .innerJoin(staff, eq(staff.id, shift.staffId))
    .innerJoin(shopDevice, eq(shopDevice.id, shift.deviceId))
    .where(and(isNotNull(shift.countedCash), sql`${startedOn} between ${r.from} and ${r.to}`))
    .orderBy(desc(shift.startedAt));
  return rows.map((s) => ({ ...s, expectedCash: s.expectedCash ?? 0, countedCash: s.countedCash ?? 0, difference: (s.countedCash ?? 0) - (s.expectedCash ?? 0) }));
}

export type OrderFilters = {
  range: Range;
  channel?: (typeof order.channel.enumValues)[number];
  status?: (typeof order.status.enumValues)[number];
  paymentStatus?: (typeof order.paymentStatus.enumValues)[number];
  limit?: number;
  offset?: number;
};

const orderWhere = (f: OrderFilters) =>
  and(
    inRange(f.range),
    f.channel && eq(order.channel, f.channel),
    f.status && eq(order.status, f.status),
    f.paymentStatus && eq(order.paymentStatus, f.paymentStatus),
  );

/** Every Order (not just sales), filtered, newest first. */
export async function orderList(db: Db, f: OrderFilters) {
  return db
    .select({
      id: order.id,
      orderNumber: order.orderNumber,
      orderDate: order.orderDate,
      placedAt: order.placedAt,
      channel: order.channel,
      fulfillment: order.fulfillment,
      status: order.status,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      customerName: order.customerName,
      total: order.total,
      refundStatus: order.refundStatus,
    })
    .from(order)
    .where(orderWhere(f))
    .orderBy(desc(order.placedAt), desc(order.id))
    .limit(f.limit ?? 100)
    .offset(f.offset ?? 0);
}

/** How many Orders match each Order status, under the other filters (the Orders page's status chips). */
export async function orderStatusCounts(db: Db, f: Omit<OrderFilters, "status" | "limit" | "offset">) {
  const rows = await db.select({ status: order.status, n: count() }).from(order).where(orderWhere(f)).groupBy(order.status);
  return Object.fromEntries(rows.map((x) => [x.status, x.n])) as Partial<Record<(typeof order.status.enumValues)[number], number>>;
}

/** What needs the Owner now, whatever the date (Sales "Needs you"): Refunds still due, oldest first, and Drinks marked Sold out. */
export async function needsYou(db: Db) {
  const [refundsDue, soldOut] = await Promise.all([
    db
      .select({ id: order.id, orderNumber: order.orderNumber, total: order.total, cancelReason: order.cancelReason })
      .from(order)
      .where(eq(order.refundStatus, "due"))
      .orderBy(order.placedAt, order.id),
    db.select({ name: drink.name }).from(drink).where(and(eq(drink.soldOut, true), eq(drink.archived, false))).orderBy(drink.name),
  ]);
  return { refundsDue, soldOut: soldOut.map((d) => d.name) };
}
