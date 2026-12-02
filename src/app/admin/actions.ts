"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { requireOwner, setCookie } from "@/lib/auth";
import { withinLimit } from "@/lib/limit";
import { COOKIE } from "@/lib/session";
import { createActivationCode, signInOwner } from "@/modules/access";

export async function signInOwnerAction(form: FormData) {
  if (!(await withinLimit("ownerSignIn"))) redirect("/admin/sign-in?error=tooManyTries");
  const token = await signInOwner(db, String(form.get("email") ?? ""), String(form.get("password") ?? ""), new Date());
  if (!token) redirect("/admin/sign-in?error=1");
  await setCookie(COOKIE.owner, token, 7 * 24 * 60 * 60);
  redirect("/admin");
}

export async function signOutOwnerAction() {
  (await cookies()).delete(COOKIE.owner);
  redirect("/admin/sign-in");
}

export async function createActivationCodeAction(form: FormData): Promise<string> {
  await requireOwner();
  return createActivationCode(db, String(form.get("label") ?? ""), new Date());
}
