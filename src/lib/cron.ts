import { timingSafeEqual } from "node:crypto";

/** Vercel Cron calls with `Authorization: Bearer $CRON_SECRET`. With no secret configured, every call is refused. */
export function cronAuthorized(header: string | null, secret = process.env.CRON_SECRET): boolean {
  if (!secret || !header) return false;
  const given = Buffer.from(header);
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
