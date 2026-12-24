"use server";
import { db } from "@/db/client";
import { requireStaff } from "@/lib/auth";
import { attempt } from "@/lib/errors";
import { shopChanged, shopOnce } from "@/lib/shop";
import { manilaDate } from "@/lib/time";
import * as ordering from "@/modules/ordering";
import { isKioskPaused, kioskStatus, msUntilOpening, setKioskPaused } from "@/modules/shop";
import { objectStorage } from "@/storage/s3";
import { staffCard } from "./board/staffCard";

/**
 * The Order board polls this (~5 s). It also runs the 30-minute auto-cancel, so a missed cron run costs nothing
 * (spec: Jobs). Staff-only, unlike the Customer's order page.
 * Pass the `version` from the last result: if nothing on the board changed since, the Orders aren't read or sent
 * again (`changed: false`). `untilOpenMs` is set while the shop is closed by Opening hours (see StaffShell's poll).
 */
export async function boardAction(since?: string) {
  const me = await requireStaff();
  const now = new Date();
  // Auto-cancel runs alongside: what it cancels writes Order events, so at worst the next poll shows it.
  const [, lastEvent, kioskPaused, status] = await Promise.all([
    ordering.autoCancelExpired(db, now),
    ordering.lastEventId(db),
    isKioskPaused(db),
    kioskStatus(db, now),
  ]);
  // Every change the board shows writes an Order event; the date turns Done today over at midnight.
  const version = `${lastEvent}:${kioskPaused}:${manilaDate(now)}`;
  const base = { now: now.getTime(), version, kioskPaused, untilOpenMs: msUntilOpening(status, now) };
  if (since === version) return { ...base, changed: false as const };
  const [open, done] = await Promise.all([ordering.openOrders(db), ordering.todaysDoneOrders(db, now)]);
  return { ...base, changed: true as const, open: open.map((o) => staffCard(o, me.shiftId)), done };
}

/** One Order's slip, for the Staff app to print as the POS rings it up. */
export async function slipAction(orderId: number) {
  await requireStaff();
  const [o, { name, address, vatRegistered }] = await Promise.all([ordering.orderById(db, Number(orderId)), shopOnce()]);
  if (!o) throw new Error("No such Order to print");
  return { o, shop: { name, address, vatRegistered } };
}

/** A short-lived signed URL for the Payment proof image (private area; Staff only). Null when there is no image. */
export async function proofUrlAction(orderId: number) {
  await requireStaff();
  const key = await ordering.proofObjectKey(db, Number(orderId));
  return key && objectStorage.presignDownload(key); // a storage failure throws, so the board can tell it apart from "no image"
}

const id = Number;
export async function approveProofAction(orderId: number) {
  const me = await requireStaff();
  return attempt(() => ordering.approvePaymentProof(db, me, id(orderId), new Date()));
}
export async function rejectProofAction(orderId: number, reason: string) {
  const me = await requireStaff();
  return attempt(() => ordering.rejectPaymentProof(db, me, id(orderId), String(reason), new Date()));
}
export async function markPaidAction(orderId: number, paidBy: "cash" | "qr_transfer") {
  const me = await requireStaff();
  return attempt(() => ordering.markPaidAtCounter(db, me, id(orderId), new Date(), paidBy === "qr_transfer" ? paidBy : "cash"));
}
export async function advanceOrderAction(orderId: number, riderName?: string) {
  const me = await requireStaff();
  return attempt(() => ordering.advanceOrder(db, me, id(orderId), new Date(), riderName === undefined ? undefined : String(riderName)));
}
export async function cancelOrderAction(orderId: number, reason: string) {
  const me = await requireStaff();
  return attempt(() => ordering.staffCancelOrder(db, me, id(orderId), String(reason), new Date()));
}
export async function refundSentAction(orderId: number) {
  const me = await requireStaff();
  return attempt(() => ordering.markRefundSent(db, me, id(orderId), new Date()));
}

/** Pause / resume Kiosk orders (story 66); recorded with who did it. */
export async function setKioskPausedAction(paused: boolean) {
  const me = await requireStaff();
  await setKioskPaused(db, paused === true, me.staffId, new Date()); // the Staff app refreshes its board data itself
  shopChanged(); // the Kiosk reads the pause from the cached shop settings
}
