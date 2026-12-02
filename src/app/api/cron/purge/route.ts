import { db } from "@/db/client";
import { alert, heartbeat } from "@/lib/alert";
import { cronAuthorized } from "@/lib/cron";
import { retentionPurge } from "@/modules/jobs";
import { clearOldAttempts } from "@/modules/limits";
import { objectStorage } from "@/storage/s3";

const UNPLACED_PROOF_DAYS = 35;

// Daily at 03:00 Manila (vercel.json): removes personal data 30 days after an Order is done.
export async function GET(req: Request) {
  if (!cronAuthorized(req.headers.get("authorization"))) return new Response("Unauthorized", { status: 401 });
  const now = new Date();
  const { purged, failed } = await retentionPurge(db, objectStorage, now);
  if (failed > 0) await alert(`Retention purge: ${failed} Order(s) kept their Payment proof because the image couldn't be deleted from storage. It retries tomorrow; check object storage if this repeats.`);
  // Proofs uploaded for Orders that were never placed: no Order points at them, so retentionPurge can't find them.
  // Attached proofs are gone by now (30 days after the Order is done; Orders never stay open for days).
  const sweptProofs = await objectStorage
    .deleteOlderThan("private", "proofs/", new Date(now.getTime() - UNPLACED_PROOF_DAYS * 86_400_000))
    .catch(async (e) => {
      console.error("Retention purge: sweeping old Payment proofs failed; will retry", e);
      await alert("Retention purge: old unused Payment proofs couldn't be deleted from storage. It retries tomorrow.");
      return 0;
    });
  await clearOldAttempts(db, now);
  await heartbeat(process.env.HEARTBEAT_URL_PURGE);
  return Response.json({ purged, failed, sweptProofs });
}
