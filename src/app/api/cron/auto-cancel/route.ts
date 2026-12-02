import { db } from "@/db/client";
import { heartbeat } from "@/lib/alert";
import { cronAuthorized } from "@/lib/cron";
import { autoCancelExpired } from "@/modules/ordering";

// Every 5 minutes (vercel.json). The Order board poll also runs it, so a missed run costs nothing. A thrown error is
// alerted by instrumentation.ts; a run that never happens shows up as a missing heartbeat.
export async function GET(req: Request) {
  if (!cronAuthorized(req.headers.get("authorization"))) return new Response("Unauthorized", { status: 401 });
  const cancelled = await autoCancelExpired(db, new Date());
  await heartbeat(process.env.HEARTBEAT_URL_AUTO_CANCEL);
  return Response.json({ cancelled });
}
