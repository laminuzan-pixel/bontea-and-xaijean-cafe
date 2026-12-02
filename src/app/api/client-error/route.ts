import { alert, safePath } from "@/lib/alert";
import { withinLimit } from "@/lib/limit";

// Crashes in the browser (Kiosk phones, counter tablets) posted by ClientErrors. Public, so capped per address,
// trimmed to one line, and order links masked like server alerts.
export async function POST(req: Request) {
  const body: unknown = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return new Response(null, { status: 400 });
  const { message, path } = body as Record<string, unknown>;
  if (typeof message !== "string" || typeof path !== "string") return new Response(null, { status: 400 });
  if (!(await withinLimit("clientError"))) return new Response(null, { status: 429 });
  const line = safePath(message.split("\n")[0]).replace(/\/order\/[\w-]+/g, "/order/…").slice(0, 300);
  const where = safePath(path.slice(0, 200));
  await alert(`Browser error on ${where}: ${line}`, { key: `browser ${where}: ${line}` });
  return new Response(null, { status: 204 });
}
