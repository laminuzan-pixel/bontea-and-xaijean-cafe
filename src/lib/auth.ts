import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/db/client";
import { COOKIE } from "@/lib/session";
import { currentStaff, isKioskTablet, ownerFromSession, type StaffActor } from "@/modules/access";

const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/" } as const;

export async function setCookie(name: string, value: string, maxAgeSeconds?: number) {
  (await cookies()).set(name, value, { ...cookieOptions, maxAge: maxAgeSeconds });
}

/** Call at the top of every Admin page and server action. */
export async function requireOwner(): Promise<{ ownerId: number }> {
  const session = ownerFromSession((await cookies()).get(COOKIE.owner)?.value, new Date());
  if (!session) redirect("/admin/sign-in");
  return session;
}

/** Whether the shop's own Kiosk tablet is asking. A Customer's phone has no device cookie, so it never reaches the database. */
export async function onKioskTablet(): Promise<boolean> {
  const deviceToken = (await cookies()).get(COOKIE.device)?.value;
  return !!deviceToken && isKioskTablet(db, deviceToken);
}

/** The acting Staff member for every Staff app page and server action. Cached per request (layout + page both check). */
export const requireStaff = cache(async (): Promise<StaffActor> => {
  const jar = await cookies();
  const deviceToken = jar.get(COOKIE.device)?.value;
  if (!deviceToken) redirect("/staff/activate");
  const actor = await currentStaff(db, jar.get(COOKIE.staff)?.value, deviceToken, new Date());
  if (!actor) redirect("/staff/sign-in");
  return actor;
});
