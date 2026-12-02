import { and, count, eq, isNull, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { order, shift, staff } from "@/db/schema";
import { UserError } from "@/lib/errors";

const total = sql<number>`coalesce(sum(${order.total}), 0)::int`;
const paidCash = and(eq(order.paymentMethod, "cash"), eq(order.paymentStatus, "paid"));

/**
 * End shift with the cash the Staff member counted → End-of-shift summary.
 * Expected cash = Cash-paid Orders taken in this Shift − cash handed back in this Shift (Cancelled Cash-paid Orders).
 */
export async function endShift(db: Db, shiftId: number, countedCash: number, now: Date) {
  if (!Number.isInteger(countedCash) || countedCash < 0) throw new UserError("badCount");
  return db.transaction(async (tx) => {
    const [[sales], [refunds], [paid]] = await Promise.all([
      tx.select({ total }).from(order).where(and(eq(order.paidShiftId, shiftId), paidCash)),
      tx.select({ total }).from(order).where(and(eq(order.cancelledShiftId, shiftId), paidCash)),
      tx.select({ n: count() }).from(order).where(eq(order.paidShiftId, shiftId)),
    ]);
    const expectedCash = sales.total - refunds.total;
    const [ended] = await tx
      .update(shift)
      .set({ endedAt: now, countedCash, expectedCash })
      .where(and(eq(shift.id, shiftId), isNull(shift.endedAt)))
      .returning();
    if (!ended) throw new UserError("shiftEnded");
    const [who] = await tx.select({ name: staff.name }).from(staff).where(eq(staff.id, ended.staffId));
    return {
      staffName: who.name,
      startedAt: ended.startedAt,
      endedAt: now,
      orders: paid.n,
      cashSales: sales.total,
      cashRefunds: refunds.total,
      expectedCash,
      countedCash,
      difference: countedCash - expectedCash,
    };
  });
}

export type ShiftSummary = Awaited<ReturnType<typeof endShift>>;
