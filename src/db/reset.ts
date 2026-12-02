import type { Db } from ".";
import * as s from "./schema";

/**
 * Wipes test/operating data and keeps the Owner, the menu (categories, Drinks and Food with their photos, options,
 * prices) and shop settings (Branch, Delivery Areas, payment QRs, Opening hours). Children first, for foreign keys.
 */
export async function resetData(db: Db) {
  await db.transaction(async (tx) => {
    await tx.delete(s.orderLineOption);
    await tx.delete(s.orderLine);
    await tx.delete(s.paymentProof);
    await tx.delete(s.orderEvent);
    await tx.delete(s.order);
    await tx.delete(s.dailyCounter); // Order numbers start again at 1
    await tx.delete(s.shift);
    await tx.update(s.shopState).set({ kioskPaused: false, pausedByStaffId: null, pausedAt: null });
    await tx.delete(s.staff);
    await tx.delete(s.shopDevice);
    await tx.delete(s.activationCode);
    await tx.delete(s.attemptLimit);
  });
}
