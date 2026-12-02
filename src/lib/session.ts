import { createHmac, timingSafeEqual } from "node:crypto";

/** Signed, expiring session token: base64url(JSON {k, id, exp}) + "." + HMAC. No DB needed to verify. */
type Kind = "owner" | "staff";

export const COOKIE = { owner: "owner_session", device: "device_token", staff: "staff_session", switched: "staff_switched" } as const;

function sign(payload: string) {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set");
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function signSession(kind: Kind, id: number, expiresAt: Date): string {
  const payload = Buffer.from(JSON.stringify({ k: kind, id, exp: expiresAt.getTime() })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

/** The session's id if the token is genuine, of this kind and unexpired; otherwise null. */
export function verifySession(token: string | undefined, kind: Kind, now: Date): number | null {
  const [payload, sig] = token?.split(".") ?? [];
  if (!payload || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const actual = Buffer.from(sig);
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
  const { k, id, exp } = JSON.parse(Buffer.from(payload, "base64url").toString());
  return k === kind && exp > now.getTime() ? id : null;
}
