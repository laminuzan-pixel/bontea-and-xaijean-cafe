"use server";
// Kiosk actions: public endpoints with no sign-in, so every argument is untrusted (the modules validate it).
import { db } from "@/db/client";
import { onKioskTablet } from "@/lib/auth";
import { attempt, UserError } from "@/lib/errors";
import { withinLimit } from "@/lib/limit";
import { menuOnce, shopOnce } from "@/lib/shop";
import { strings } from "@/lib/strings";
import { statusAt } from "@/modules/shop";
import * as ordering from "@/modules/ordering";
import { objectStorage } from "@/storage/s3";
import { customerView } from "./order/customerView";
import { slipReceipts } from "./slipReceipt";

async function view(token: string) {
  const o = await ordering.orderByToken(db, String(token));
  return o && customerView(o);
}

export async function proofUploadAction(contentType: string, size: number) {
  if (!(await withinLimit("proofUpload"))) throw new UserError("tooManyTries");
  return ordering.paymentProofUpload(objectStorage, String(contentType), Number(size));
}

export async function placeOrderAction(input: ordering.KioskOrderInput) {
  return attempt(async () => {
    if (!(await withinLimit("placeOrder"))) throw new UserError("tooManyTries");
    const tablet = await onKioskTablet();
    const o = await ordering.placeKioskOrder(db, input, new Date(), tablet);
    return { token: o.publicToken, orderNumber: o.orderNumber, total: o.total, receipts: tablet ? await receiptsFor(o.id) : null };
  });
}

/** The Order slip for the Kiosk tablet to print. The Order is placed by now, so failing here may only cost the slip. */
async function receiptsFor(orderId: number) {
  try {
    const [o, shop] = await Promise.all([ordering.orderById(db, orderId), shopOnce()]);
    return o && slipReceipts(o, shop);
  } catch (e) {
    console.error("Order slip not loaded for the Kiosk tablet", orderId, e);
    return null;
  }
}

/**
 * The order page polls this. Read-only on purpose: anyone can call it, so the 30-minute auto-cancel runs from the
 * cron and the Order board poll (spec: Jobs), not here.
 */
export async function orderStatusAction(token: string) {
  return view(token);
}

/** Your orders: the Orders saved on this phone as they are now, with each line's Drink photo (null if none). Unknown tokens come back null. */
export async function savedOrdersAction(tokens: string[]) {
  const list = Array.isArray(tokens) ? tokens.slice(0, 10).map(String) : []; // the phone keeps at most 10
  const [found, menu] = await Promise.all([ordering.ordersByTokens(db, list), menuOnce()]);
  const byToken = new Map(found.map((o) => [o.publicToken, o]));
  const photoKey = new Map(menu.categories.flatMap((c) => c.drinks).map((d) => [d.id, d.photoKey]));
  return list.map((t) => byToken.get(t) ?? null).map(
    (o) =>
      o && {
        ...customerView(o),
        photos: o.lines.map((l) => {
          const key = l.drinkId && photoKey.get(l.drinkId);
          return key ? objectStorage.publicUrl(key) : null;
        }),
      },
  );
}

export async function resubmitProofAction(token: string, key: string) {
  return attempt(async () => {
    await ordering.submitPaymentProof(db, objectStorage, String(token), String(key), new Date());
    return view(token);
  });
}

export async function cancelOrderAction(token: string) {
  return attempt(async () => {
    await ordering.customerCancelOrder(db, String(token), new Date());
    return view(token);
  });
}

/** The Kiosk header's shop name and open status, for the Shared pages. Undefined if the database can't be read: those pages must still show. */
export async function kioskHeaderAction() {
  const k = strings.kiosk;
  try {
    const b = await shopOnce();
    const s = statusAt(b.hours, b.kioskPaused, new Date());
    const text = s.accepting ? k.openNow : s.reason === "paused" ? k.pausedNow : k.closedNow;
    return { shopName: b.name, status: { text: b.address ? `${text} · ${b.address}` : text, open: s.accepting } };
  } catch {
    return undefined;
  }
}
