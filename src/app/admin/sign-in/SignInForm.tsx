"use client";
import { Notice, TextField } from "@/app/bontea/ds";
import { errorMessage } from "@/lib/errors";
import { strings } from "@/lib/strings";
import { signInOwnerAction } from "../actions";

const t = strings.admin;

/** A wrong pair comes back as ?error. Sign in stays on (the canvas greys it out while empty) so browser autofill, which React doesn't see, can still submit; `required` catches empty fields. */
export function SignInForm({ shopName, error }: { shopName: string; error?: string }) {
  return (
    <form action={signInOwnerAction} className="ad-si-form" aria-labelledby="ad-si-h">
      <h1 className="ad-title" id="ad-si-h">
        {t.signInTitle}
      </h1>
      <p className="ad-sub">{t.signInPage.sub(shopName)}</p>
      {error && <Notice tone="danger">{errorMessage(error) ?? t.wrongPassword}</Notice>}
      <TextField label={t.email} name="email" type="email" autoComplete="username" required />
      <TextField label={t.password} name="password" type="password" autoComplete="current-password" required />
      <button type="submit" className="bt-btn bt-btn-primary bt-btn-kiosk bt-btn-block ad-si-go">
        {t.signIn}
      </button>
    </form>
  );
}
