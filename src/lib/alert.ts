import "server-only";

const DEDUPE_MS = 10 * 60_000; // the same alert at most once per 10 minutes per server instance
const TIMEOUT_MS = 5_000;
const sent = new Map<string, number>();

/**
 * Something the Owner (or whoever runs the shop's tech) must hear about: logged, and posted to ALERT_WEBHOOK_URL
 * (a Slack, Discord or Google Chat incoming webhook) as JSON `{ text, content }`. Repeats (same `key`, default the text)
 * are dropped for 10 minutes,
 * so a failing 3-second poll can't flood the channel. Never put personal data in `text`.
 */
export async function alert(text: string, { key = text, now = Date.now() }: { key?: string; now?: number } = {}): Promise<void> {
  console.error("[alert]", text);
  const url = process.env.ALERT_WEBHOOK_URL;
  if (!url || (sent.get(key) ?? -Infinity) > now - DEDUPE_MS) return;
  sent.set(key, now);
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, content: text }), // Slack/Google Chat read `text`, Discord `content`
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    console.error("Alert webhook failed", e);
  }
}

/** "I ran": pings a cron-monitoring URL so a job that silently stops running gets noticed. Optional. */
export async function heartbeat(url: string | undefined): Promise<void> {
  if (!url) return;
  await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) }).catch((e) => console.error("Heartbeat failed", e));
}

/**
 * An error as one safe line: name and first line of the message only. Query errors list their parameters (phone
 * numbers, addresses) after the first line, so those never leave the server.
 */
export function describeError(e: unknown): string {
  const message = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  // The underlying cause's code (e.g. ECONNREFUSED, a Postgres SQLSTATE) says why, without its message's data.
  const code = e instanceof Error && e.cause && typeof e.cause === "object" && "code" in e.cause ? ` [cause: ${String(e.cause.code)}]` : "";
  return message.split("\n")[0].slice(0, 300) + code;
}

/** A request path without its query string, and with private order links masked. */
export const safePath = (path: string) => path.split("?")[0].replace(/\/order\/[^/]+/, "/order/…");
