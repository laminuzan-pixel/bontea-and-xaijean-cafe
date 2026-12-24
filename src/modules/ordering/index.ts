// Ordering: every command checks the transition with a conditional update (racing taps can't double-apply),
// records who acted, and appends an Order event.
import { and, asc, desc, eq, getTableColumns, inArray, lte, max, ne, notExists, sql, type SQL } from "drizzle-orm";
import type { Db, Tx } from "@/db";
import { deliveryZone, order, orderEvent, orderLine, orderLineOption, paymentProof } from "@/db/schema";
import { required, UserError } from "@/lib/errors";
import { randomToken } from "@/lib/hash";
import { isPhMobile } from "@/lib/phone";
import { manilaDate } from "@/lib/time";
import { IMAGE_TYPES, type Storage } from "@/storage";
import { readMenu } from "../menu";
import { priceOrder, type CartLine, type PricedLine } from "../pricing";
import { isAcceptingKioskOrders, theBranch } from "../shop";
import { nextOrderNumber } from "./orderNumber";

const UNPAID_LIMIT_MS = 30 * 60_000;
export const UNPAID_REASON = "Unpaid after 30 minutes";
export const CUSTOMER_CANCEL_REASON = "Cancelled by the Customer";
const OPEN = ["new", "brewing", "ready", "out_for_delivery"] as const;
const DONE = ["completed", "cancelled"] as const;
const PROOF_KEY = /^proofs\/[\w-]+\.(jpg|png|webp)$/;
const MAX_PROOF_BYTES = 5 * 1024 * 1024;
const MAX_TEXT = 200; // per Customer-typed field

type OrderRow = typeof order.$inferSelect;
type Status = OrderRow["status"];
// The acting Staff member and their open Shift (access.StaffActor fits): money taken or handed back counts toward that Shift.
type StaffRef = { staffId: number; shiftId: number };

const customer = { actor: "customer", staffId: null } as const;
const system = { actor: "system", staffId: null } as const;
const byStaff = (s: StaffRef) => ({ actor: "staff" as const, staffId: s.staffId });
type Who = typeof customer | typeof system | ReturnType<typeof byStaff>;

const logEvent = (tx: Tx, orderId: number, from: string | null, to: string, who: Who, now: Date) =>
  tx.insert(orderEvent).values({ orderId, from, to, ...who, at: now });

/** Updates the one Order matching `where` (its expected state) or fails with badTransition; logs the event. */
async function transition(tx: Tx, where: SQL[], set: Partial<OrderRow>, from: string, to: string, who: Who, now: Date) {
  const [row] = await tx.update(order).set(set).where(and(...where)).returning({ id: order.id });
  if (!row) throw new UserError("badTransition");
  await logEvent(tx, row.id, from, to, who, now);
}

/** For a where on `order`: no Payment proof of this Order is waiting for Staff. */
const noProofAwaitingReview = (tx: Tx) =>
  notExists(
    tx
      .select({ id: paymentProof.id })
      .from(paymentProof)
      .where(and(eq(paymentProof.orderId, order.id), eq(paymentProof.review, "submitted"))),
  );

async function findOrder(db: Db, orderId: number) {
  const [o] = await db.select().from(order).where(eq(order.id, orderId));
  if (!o) throw new UserError("badTransition");
  return o;
}

// ── Placement ─────────────────────────────────────────────────────────

/**
 * Presigned upload for a Payment proof (private area). Anyone at the Kiosk can ask, so the size is capped and signed.
 * The key is then passed to placement or re-upload.
 */
export async function paymentProofUpload(storage: Storage, contentType: string, size: number) {
  const ext = IMAGE_TYPES[contentType];
  if (!ext) throw new UserError("photoType");
  if (!Number.isInteger(size) || size < 1 || size > MAX_PROOF_BYTES) throw new UserError("photoSize");
  const key = `proofs/${randomToken(12)}.${ext}`;
  return { key, url: await storage.presignUpload("private", key, contentType, size) };
}

type NewOrder = Omit<typeof order.$inferInsert, "id" | "branchId" | "orderNumber" | "orderDate" | "publicToken" | "placedAt">;

async function insertOrder(db: Db, branchId: number, values: NewOrder, lines: PricedLine[], who: Who, now: Date, proofKey?: string) {
  const orderDate = manilaDate(now);
  return db.transaction(async (tx) => {
    const orderNumber = await nextOrderNumber(tx, branchId, orderDate);
    const [row] = await tx
      .insert(order)
      .values({ ...values, branchId, orderNumber, orderDate, publicToken: randomToken(24), placedAt: now })
      .returning({ id: order.id, publicToken: order.publicToken, orderNumber: order.orderNumber, total: order.total });
    // Two batched inserts: the daily counter row stays locked until commit, so keep this short.
    const lineIds = await tx
      .insert(orderLine)
      .values(lines.map(({ options: _, ...l }) => ({ ...l, orderId: row.id })))
      .returning({ id: orderLine.id });
    const options = lines.flatMap((l, i) => l.options.map((o) => ({ ...o, orderLineId: lineIds[i].id })));
    if (options.length) await tx.insert(orderLineOption).values(options);
    if (proofKey) await tx.insert(paymentProof).values({ orderId: row.id, objectKey: proofKey, uploadedAt: now });
    await logEvent(tx, row.id, null, values.status, who, now);
    return row;
  });
}

const menuDrinks = async (db: Db) => (await readMenu(db)).categories.flatMap((c) => c.drinks);

export type KioskOrderInput = {
  customerName: string;
  fulfillment: "pickup" | "delivery";
  paymentMethod: "cash" | "qr_transfer";
  lines: CartLine[];
  proofKey?: string;
  delivery?: { zoneId: number; address: string; landmark: string; phone: string };
  dineIn?: boolean; // asked on the Kiosk tablet only
};

/**
 * A Customer's Kiosk Order: New + Unpaid (with its Payment proof Submitted when paying by QR transfer).
 * `onTablet`: placed on the shop's Kiosk tablet, which has its own Channel and Dine-in or Take-out.
 */
export async function placeKioskOrder(db: Db, input: KioskOrderInput, now: Date, onTablet = false) {
  const d = input.delivery;
  if ([input.customerName, d?.address, d?.landmark, d?.phone].some((s) => (s?.length ?? 0) > MAX_TEXT)) throw new UserError("tooLong");
  const customerName = required(input.customerName);
  if (!(await isAcceptingKioskOrders(db, now))) throw new UserError("kioskClosed");

  let delivery: Pick<NewOrder, "deliveryZoneId" | "deliveryZoneName" | "address" | "landmark" | "phone"> = {};
  let fee = 0;
  let minimum: number | null = null;
  if (input.fulfillment === "delivery") {
    if (input.paymentMethod !== "qr_transfer") throw new UserError("deliveryNeedsQr");
    const [zone] = d
      ? await db.select().from(deliveryZone).where(and(eq(deliveryZone.id, d.zoneId), eq(deliveryZone.active, true)))
      : [];
    if (!d || !zone) throw new UserError("badZone");
    const address = d.address.trim();
    const phone = d.phone.trim();
    if (!address || !phone) throw new UserError("deliveryDetails");
    if (!isPhMobile(phone)) throw new UserError("badPhone");
    delivery = { deliveryZoneId: zone.id, deliveryZoneName: zone.name, address, landmark: d.landmark.trim(), phone };
    fee = zone.fee;
    minimum = zone.minimum;
  }
  if (input.paymentMethod === "qr_transfer") {
    if (!input.proofKey) throw new UserError("proofRequired");
    if (!PROOF_KEY.test(input.proofKey)) throw new UserError("photoNotOwned");
  }

  const [drinks, b] = await Promise.all([menuDrinks(db), theBranch(db)]);
  const priced = priceOrder({ drinks, lines: input.lines, deliveryFee: fee, allowSeniorPwd: false, vatRegistered: b.vatRegistered });
  if (minimum !== null && priced.subtotal < minimum) throw new UserError("belowMinimum");

  return insertOrder(
    db,
    b.id,
    {
      channel: onTablet ? "kiosk_tablet" : "kiosk",
      fulfillment: input.fulfillment,
      dineIn: onTablet && input.dineIn === true,
      status: "new",
      paymentStatus: "unpaid",
      paymentMethod: input.paymentMethod,
      customerName,
      ...delivery,
      deliveryFee: priced.deliveryFee,
      subtotal: priced.subtotal,
      discount: 0,
      total: priced.total,
    },
    priced.lines,
    customer,
    now,
    input.paymentMethod === "qr_transfer" ? input.proofKey : undefined,
  );
}

export type CounterOrderInput = {
  lines: CartLine[];
  paymentMethod: "cash" | "qr_transfer";
  dineIn: boolean;
  customerName?: string;
  seniorPwd?: { name: string; idNumber: string };
};

/** A walk-in Order rung up at the POS: paid on the spot, so it goes straight to Brewing. */
export async function ringUpCounterOrder(db: Db, staff: StaffRef, input: CounterOrderInput, now: Date) {
  const holder = input.seniorPwd && { name: input.seniorPwd.name.trim(), id: input.seniorPwd.idNumber.trim() };
  const ticked = input.lines.some((l) => l.seniorPwd === true);
  if ((holder && (!holder.name || !holder.id)) || (ticked && !holder)) throw new UserError("seniorPwdDetails");
  if (holder && !ticked) throw new UserError("seniorPwdLines");
  const [drinks, b] = await Promise.all([menuDrinks(db), theBranch(db)]);
  const priced = priceOrder({ drinks, lines: input.lines, deliveryFee: 0, allowSeniorPwd: true, vatRegistered: b.vatRegistered });
  return insertOrder(
    db,
    b.id,
    {
      channel: "counter",
      fulfillment: "pickup",
      status: "brewing",
      paymentStatus: "paid",
      paymentMethod: input.paymentMethod,
      customerName: input.customerName?.trim() ?? "",
      dineIn: input.dineIn,
      deliveryFee: 0,
      subtotal: priced.subtotal,
      discount: priced.discount,
      total: priced.total,
      seniorPwdName: holder?.name ?? null,
      seniorPwdId: holder?.id ?? null,
      placedByStaffId: staff.staffId,
      paidShiftId: staff.shiftId,
    },
    priced.lines,
    byStaff(staff),
    now,
  );
}

// ── Payment ───────────────────────────────────────────────────────────

const awaitingPayment = (orderId: number) => [eq(order.id, orderId), eq(order.status, "new"), eq(order.paymentStatus, "unpaid")];
const paidAndBrewing = (s: StaffRef) => ({ status: "brewing", paymentStatus: "paid", paidShiftId: s.shiftId }) as const;

/** Customer uploads a new Payment proof after a rejection; it goes back to Submitted. The rejected image is deleted. */
export async function submitPaymentProof(db: Db, storage: Storage, publicToken: string, key: string, now: Date) {
  if (!PROOF_KEY.test(key)) throw new UserError("photoNotOwned");
  const oldKey = await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ orderId: order.id, key: paymentProof.objectKey })
      .from(order)
      .innerJoin(paymentProof, eq(paymentProof.orderId, order.id))
      .where(and(eq(order.publicToken, publicToken), eq(order.status, "new"), eq(order.paymentStatus, "unpaid"), eq(paymentProof.review, "rejected")));
    if (!row) throw new UserError("badTransition");
    const [updated] = await tx
      .update(paymentProof)
      .set({ objectKey: key, review: "submitted", rejectReason: null, reviewedByStaffId: null, reviewedAt: null, uploadedAt: now })
      .where(and(eq(paymentProof.orderId, row.orderId), eq(paymentProof.review, "rejected")))
      .returning({ id: paymentProof.id });
    if (!updated) throw new UserError("badTransition");
    await logEvent(tx, row.orderId, "proof_rejected", "proof_submitted", customer, now);
    return row.key;
  });
  if (oldKey) await storage.delete("private", oldKey).catch((e) => console.error("Payment proof cleanup failed", oldKey, e));
}

export async function approvePaymentProof(db: Db, staff: StaffRef, orderId: number, now: Date) {
  await db.transaction(async (tx) => {
    const [proof] = await tx
      .update(paymentProof)
      .set({ review: "approved", reviewedByStaffId: staff.staffId, reviewedAt: now })
      .where(and(eq(paymentProof.orderId, orderId), eq(paymentProof.review, "submitted")))
      .returning({ id: paymentProof.id });
    if (!proof) throw new UserError("badTransition");
    await transition(tx, awaitingPayment(orderId), paidAndBrewing(staff), "new", "brewing", byStaff(staff), now);
  });
}

export async function rejectPaymentProof(db: Db, staff: StaffRef, orderId: number, reason: string, now: Date) {
  const why = reason.trim();
  if (!why) throw new UserError("reasonRequired");
  await db.transaction(async (tx) => {
    const [o] = await tx.select({ id: order.id }).from(order).where(and(...awaitingPayment(orderId))).for("update");
    const [proof] = o
      ? await tx
          .update(paymentProof)
          .set({ review: "rejected", rejectReason: why, reviewedByStaffId: staff.staffId, reviewedAt: now })
          .where(and(eq(paymentProof.orderId, orderId), eq(paymentProof.review, "submitted")))
          .returning({ id: paymentProof.id })
      : [];
    if (!proof) throw new UserError("badTransition");
    await logEvent(tx, orderId, "proof_submitted", "proof_rejected", byStaff(staff), now);
  });
}

/** A Kiosk Order to be paid at the counter was: in cash, or by the counter's QR code, which must stay out of the cash count. */
export async function markPaidAtCounter(db: Db, staff: StaffRef, orderId: number, now: Date, paidBy: OrderRow["paymentMethod"] = "cash") {
  await db.transaction((tx) =>
    transition(tx, [...awaitingPayment(orderId), eq(order.paymentMethod, "cash")], { ...paidAndBrewing(staff), paymentMethod: paidBy }, "new", "brewing", byStaff(staff), now),
  );
}

// ── Order status ──────────────────────────────────────────────────────

const NEXT: Partial<Record<Status, (o: OrderRow) => Status>> = {
  brewing: () => "ready",
  ready: (o) => (o.fulfillment === "delivery" ? "out_for_delivery" : "completed"),
  out_for_delivery: () => "completed",
};

/** One tap to the next Order status. New only leaves through payment, so Brewing never starts before Paid. */
export async function advanceOrder(db: Db, staff: StaffRef, orderId: number, now: Date, riderName?: string) {
  const o = await findOrder(db, orderId);
  const to = NEXT[o.status]?.(o);
  if (!to) throw new UserError("badTransition");
  const set: Partial<OrderRow> = { status: to };
  if (to === "out_for_delivery") {
    set.riderName = riderName?.trim();
    if (!set.riderName) throw new UserError("riderRequired");
  }
  await db.transaction((tx) => transition(tx, [eq(order.id, orderId), eq(order.status, o.status)], set, o.status, to, byStaff(staff), now));
}

// ── Cancelling and Refunds ────────────────────────────────────────────

/** Customers may cancel only while Unpaid. */
export async function customerCancelOrder(db: Db, publicToken: string, now: Date) {
  const [inReview] = await db
    .select({ id: paymentProof.id })
    .from(paymentProof)
    .innerJoin(order, eq(order.id, paymentProof.orderId))
    .where(and(eq(order.publicToken, publicToken), eq(paymentProof.review, "submitted")));
  // They may already have sent the money; Staff decide (and flag a Refund) instead.
  if (inReview) throw new UserError("proofInReview");
  await db.transaction((tx) =>
    transition(
      tx,
      [eq(order.publicToken, publicToken), eq(order.status, "new"), eq(order.paymentStatus, "unpaid"), noProofAwaitingReview(tx)],
      { status: "cancelled", cancelReason: CUSTOMER_CANCEL_REASON },
      "new",
      "cancelled",
      customer,
      now,
    ),
  );
}

/** Staff may cancel any open Order, with a reason. A Paid QR-transfer Order then owes a Refund. */
export async function staffCancelOrder(db: Db, staff: StaffRef, orderId: number, reason: string, now: Date) {
  const why = reason.trim();
  if (!why) throw new UserError("reasonRequired");
  const o = await findOrder(db, orderId);
  if (!(OPEN as readonly Status[]).includes(o.status)) throw new UserError("badTransition");
  const refundDue = o.paymentStatus === "paid" && o.paymentMethod === "qr_transfer";
  await db.transaction((tx) =>
    transition(
      tx,
      [eq(order.id, orderId), eq(order.status, o.status), eq(order.paymentStatus, o.paymentStatus)],
      { status: "cancelled", cancelReason: why, cancelledByStaffId: staff.staffId, cancelledShiftId: staff.shiftId, refundStatus: refundDue ? "due" : null },
      o.status,
      "cancelled",
      byStaff(staff),
      now,
    ),
  );
}

/** The Refund was sent back outside the app. */
export async function markRefundSent(db: Db, staff: StaffRef, orderId: number, now: Date) {
  await db.transaction((tx) =>
    transition(tx, [eq(order.id, orderId), eq(order.refundStatus, "due")], { refundStatus: "sent" }, "refund_due", "refund_sent", byStaff(staff), now),
  );
}

/**
 * Kiosk Orders still Unpaid 30 minutes after placing are cancelled. Returns how many. Safe to run any time.
 * Orders whose Payment proof is waiting for Staff are left alone: the Customer may already have sent the money.
 */
export async function autoCancelExpired(db: Db, now: Date): Promise<number> {
  const cancel = db
    .update(order)
    .set({ status: "cancelled", cancelReason: UNPAID_REASON })
    .where(
      and(
        ne(order.channel, "counter"),
        eq(order.status, "new"),
        eq(order.paymentStatus, "unpaid"),
        lte(order.placedAt, new Date(now.getTime() - UNPAID_LIMIT_MS)),
        noProofAwaitingReview(db),
      ),
    )
    .returning({ id: order.id });
  // One statement (the update in a CTE, its events inserted from it): atomic without a transaction and a single round
  // trip, as the Order board poll runs this every few seconds. Raw SQL because Drizzle's insert-select names the identity id.
  const result = await db.execute(sql`
    with cancelled as (${cancel.getSQL()})
    insert into ${orderEvent} ("orderId", "from", "to", "actor", "at")
    select id, 'new', 'cancelled', ${system.actor}::actor_kind, ${now.toISOString()}::timestamptz from cancelled
    returning id`);
  return (result as unknown as { rows: unknown[] }).rows.length; // node-postgres and PGlite results both carry rows
}

// ── Queries ───────────────────────────────────────────────────────────

/** Orders with their lines, options and Payment proof review (never the proof's object key). */
async function withDetails(db: Db, rows: OrderRow[]) {
  if (!rows.length) return [];
  const ids = rows.map((r) => r.id);
  // All three at once: options are found through their line's Order, not by waiting for the line ids.
  const [lines, options, proofs] = await Promise.all([
    db.select().from(orderLine).where(inArray(orderLine.orderId, ids)).orderBy(asc(orderLine.id)),
    db
      .select(getTableColumns(orderLineOption))
      .from(orderLineOption)
      .innerJoin(orderLine, eq(orderLine.id, orderLineOption.orderLineId))
      .where(inArray(orderLine.orderId, ids))
      .orderBy(asc(orderLineOption.id)),
    db
      .select({ orderId: paymentProof.orderId, review: paymentProof.review, rejectReason: paymentProof.rejectReason })
      .from(paymentProof)
      .where(inArray(paymentProof.orderId, ids)),
  ]);
  return rows.map((r) => ({
    ...r,
    lines: lines.filter((l) => l.orderId === r.id).map((l) => ({ ...l, options: options.filter((o) => o.orderLineId === l.id) })),
    proof: proofs.find((p) => p.orderId === r.id) ?? null,
  }));
}

export type OrderDetails = Awaited<ReturnType<typeof withDetails>>[number];

/** The Order board: every open Order, oldest first. */
export async function openOrders(db: Db) {
  return withDetails(db, await db.select().from(order).where(inArray(order.status, OPEN)).orderBy(asc(order.placedAt), asc(order.id)));
}

/** The Customer's order page, by its unguessable public token. */
export async function orderByToken(db: Db, publicToken: string): Promise<OrderDetails | null> {
  const [o] = await withDetails(db, await db.select().from(order).where(eq(order.publicToken, publicToken)));
  return o ?? null;
}

/** Several Orders by public token ("Your orders" on the Customer's phone), in one read. Unknown tokens are left out. */
export async function ordersByTokens(db: Db, publicTokens: string[]): Promise<OrderDetails[]> {
  if (!publicTokens.length) return [];
  return withDetails(db, await db.select().from(order).where(inArray(order.publicToken, publicTokens)));
}

/** Today's (Manila) Completed and Cancelled Orders, newest first: just what the board's done list shows (it's polled). */
export async function todaysDoneOrders(db: Db, now: Date) {
  return db
    .select({ id: order.id, orderNumber: order.orderNumber, status: order.status, customerName: order.customerName, cancelReason: order.cancelReason, refundStatus: order.refundStatus })
    .from(order)
    .where(and(eq(order.orderDate, manilaDate(now)), inArray(order.status, DONE)))
    .orderBy(desc(order.placedAt), desc(order.id));
}

/** The newest Order event's id (0 with none). Every Order change writes one, so it tells the board poll whether to read Orders. */
export async function lastEventId(db: Db): Promise<number> {
  const [row] = await db.select({ id: max(orderEvent.id) }).from(orderEvent);
  return row?.id ?? 0;
}

/** One Order for Staff (Order slip), by id. */
export async function orderById(db: Db, orderId: number): Promise<OrderDetails | null> {
  const [o] = await withDetails(db, await db.select().from(order).where(eq(order.id, orderId)));
  return o ?? null;
}

/** The Payment proof image's storage key, for a Staff-only signed URL. Null once purged or if there is none. */
export async function proofObjectKey(db: Db, orderId: number): Promise<string | null> {
  const [p] = await db.select({ key: paymentProof.objectKey }).from(paymentProof).where(eq(paymentProof.orderId, orderId));
  return p?.key ?? null;
}
