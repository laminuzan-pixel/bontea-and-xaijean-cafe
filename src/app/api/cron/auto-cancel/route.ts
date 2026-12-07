import { db } from "@/db/client";
import { heartbeat } from "@/lib/alert";
import { cronAuthorized } from "@/lib/cron";
import { autoCancelExpired } from "@/modules/ordering";

// Daily at 04:00 Manila (vercel.json; Hobby allows daily crons only). The Order board poll runs it every 5s while open,
// so this is only a backstop for when no board is open. A thrown error is
// alerted by instrumentation.ts; a run that never happens shows up as a missing heartbeat.
export async function GET(req: Request) {
  if (!cronAuthorized(req.headers.get("authorization"))) return new Response("Unauthorized", { status: 401 });
  const cancelled = await autoCancelExpired(db, new Date());
  await heartbeat(process.env.HEARTBEAT_URL_AUTO_CANCEL);
  return Response.json({ cancelled });
}
