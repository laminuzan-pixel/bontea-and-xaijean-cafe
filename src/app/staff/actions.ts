"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { requireStaff, setCookie } from "@/lib/auth";
import { withinLimit } from "@/lib/limit";
import { COOKIE } from "@/lib/session";
import { activateDevice, signInStaff } from "@/modules/access";

const DEVICE_COOKIE_SECONDS = 400 * 24 * 60 * 60; // browsers cap cookies at 400 days

export async function activateDeviceAction(form: FormData) {
  if (!(await withinLimit("activate"))) redirect("/staff/activate?error=tooManyTries");
  const kiosk = form.has("kiosk"); // which of the two buttons was tapped
  const token = await activateDevice(db, String(form.get("code") ?? ""), new Date(), kiosk);
  if (!token) redirect("/staff/activate?error=1");
  await setCookie(COOKIE.device, token, DEVICE_COOKIE_SECONDS);
  redirect(kiosk ? "/" : "/staff/sign-in");
}

/** Switch staff: signs this person out of the device. Their Shift stays open and resumes at their next PIN. */
export async function switchStaffAction() {
  const me = await requireStaff();
  (await cookies()).delete(COOKIE.staff);
  await setCookie(COOKIE.switched, me.name); // only for the PIN screen's "Switching staff" line
  redirect("/staff/sign-in");
}

/** PIN sign-in, also used by Switch staff. */
export async function signInStaffAction(form: FormData) {
  const deviceToken = (await cookies()).get(COOKIE.device)?.value;
  if (!deviceToken) redirect("/staff/activate");
  const result = await signInStaff(db, deviceToken, String(form.get("pin") ?? ""), new Date());
  if (!result.ok) redirect(`/staff/sign-in?error=${result.reason}`);
  await setCookie(COOKIE.staff, result.staffSession); // browser-session cookie; the Shift bounds it
  (await cookies()).delete(COOKIE.switched);
  redirect("/staff");
}
