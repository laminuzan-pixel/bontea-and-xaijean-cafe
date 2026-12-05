// Jobs run by Vercel Cron (spec: Jobs). The 30-minute auto-cancel lives in Ordering (`autoCancelExpired`).
import { and, eq, exists, inArray, isNotNull, lte, notInArray, or, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { order, orderEvent, paymentProof } from "@/db/schema";
import type { Storage } from "@/storage";

const RETENTION_MS = 30 * 24 * 60 * 60_000;
const BATCH = 200;
const TIME_BUDGET_MS = 45_000; // stay inside the function time limit; anything left is picked up next run

/**
 * Retention purge (stories 101, 103): 30 days after an Order was Completed or Cancelled, remove the Customer's phone,
 * address and landmark and delete the Payment proof image. The Order, its lines and totals stay for reports.
 * Works through the whole backlog in batches. Returns how many Orders were purged, and how many were left because an
 * image couldn't be deleted (retried next run; the cron route alerts on those).
 */
export async function retentionPurge(db: Db, storage: Storage, now: Date, batch = BATCH): Promise<{ purged: number; failed: number }> {
  const cutoff = new Date(now.getTime() - RETENTION_MS);
  const doneBeforeCutoff = exists(
    db
      .select({ id: orderEvent.id })
      .from(orderEvent)
      .where(and(eq(orderEvent.orderId, order.id), sql`${orderEvent.to} = ${order.status}::text`, lte(orderEvent.at, cutoff))),
  );
  // Not a correlated EXISTS per Order: Postgres builds this small set once, so Orders already purged are ruled out by
  // cheap checks before the Order event lookup.
  const hasProofImage = inArray(order.id, db.select({ id: paymentProof.orderId }).from(paymentProof).where(isNotNull(paymentProof.objectKey)));

  const started = Date.now();
  const failed: number[] = []; // skipped for the rest of this run, so a stuck image can't loop forever
  let purged = 0;
  for (;;) {
    const due = await db
      .select({ id: order.id })
      .from(order)
      .where(
        and(
          inArray(order.status, ["completed", "cancelled"]),
          doneBeforeCutoff,
          or(isNotNull(order.phone), isNotNull(order.address), isNotNull(order.landmark), hasProofImage),
          failed.length ? notInArray(order.id, failed) : undefined,
        ),
      )
      .limit(batch);
    for (const { id } of due) {
      if (await purgeOne(db, storage, id, now)) purged++;
      else failed.push(id);
    }
    if (due.length < batch || Date.now() - started > TIME_BUDGET_MS) return { purged, failed: failed.length };
  }
}

/** One Order: delete its images, then clear its personal data. False if an image delete failed (nothing changed). */
async function purgeOne(db: Db, storage: Storage, id: number, now: Date): Promise<boolean> {
  const images = await db
    .select({ key: paymentProof.objectKey })
    .from(paymentProof)
    .where(and(eq(paymentProof.orderId, id), isNotNull(paymentProof.objectKey)));
  try {
    // Images first: if a delete fails we keep the key, so the image is never orphaned with no record of it.
    await Promise.all(images.map((p) => storage.delete("private", p.key!)));
  } catch (e) {
    console.error("Retention purge: Payment proof delete failed; will retry", id, e);
    return false;
  }
  await db.transaction(async (tx) => {
    await tx.update(order).set({ phone: null, address: null, landmark: null }).where(eq(order.id, id));
    await tx
      .update(paymentProof)
      .set({ objectKey: null, purgedAt: now })
      .where(and(eq(paymentProof.orderId, id), isNotNull(paymentProof.objectKey)));
  });
  return true;
}
