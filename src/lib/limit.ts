import "server-only";
import { headers } from "next/headers";
import { db } from "@/db/client";
import { allowAttempt, type Limit } from "@/modules/limits";

const MIN = 60_000;

// Per caller's address. Shop Wi-Fi puts many Customers behind one address, so the Kiosk limits are generous.
export const LIMITS = {
  ownerSignIn: { max: 10, windowMs: 15 * MIN },
  activate: { max: 10, windowMs: 15 * MIN },
  placeOrder: { max: 30, windowMs: 10 * MIN },
  proofUpload: { max: 30, windowMs: 10 * MIN },
  clientError: { max: 20, windowMs: 10 * MIN },
} satisfies Record<string, Limit>;

/** Counts one try of `what` from this caller; false once they're over the limit. */
export async function withinLimit(what: keyof typeof LIMITS, extra = ""): Promise<boolean> {
  const h = await headers();
  // Vercel sets x-forwarded-for to the real client address (first entry); local runs have none.
  const ip = h.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  return allowAttempt(db, `${what}:${ip}${extra && `:${extra}`}`, LIMITS[what], new Date());
}
