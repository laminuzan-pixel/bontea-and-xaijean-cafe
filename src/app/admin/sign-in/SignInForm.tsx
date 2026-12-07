"use client";
import { useState } from "react";
import { Icon, Notice, TextField } from "@/app/bontea/ds";
import { errorMessage } from "@/lib/errors";
import { strings } from "@/lib/strings";
import { signInOwnerAction } from "../actions";

const t = strings.admin;

/** A wrong pair comes back as ?error. Sign in stays on (the canvas greys it out while empty) so browser autofill, which React doesn't see, can still submit; `required` catches empty fields. */
export function SignInForm({ shopName, error }: { shopName: string; error?: string }) {
  const [shown, setShown] = useState(false);
  return (
    <form action={signInOwnerAction} className="ad-si-form" aria-labelledby="ad-si-h">
      <h1 className="ad-title" id="ad-si-h">
        {t.signInTitle}
      </h1>
      <p className="ad-sub">{t.signInPage.sub(shopName)}</p>
      {error && <Notice tone="danger">{errorMessage(error) ?? t.wrongPassword}</Notice>}
      <TextField label={t.email} name="email" type="email" autoComplete="username" required />
      <div className="ad-si-pw">
        <TextField label={t.password} name="password" type={shown ? "text" : "password"} autoComplete="current-password" required />
        <button type="button" className="ad-si-eye" aria-label={t.showPassword} aria-pressed={shown} onClick={() => setShown(!shown)}>
          <Icon name={shown ? "eyeOff" : "eye"} />
        </button>
      </div>
      <button type="submit" className="bt-btn bt-btn-primary bt-btn-kiosk bt-btn-block ad-si-go">
        {t.signIn}
      </button>
    </form>
  );
}
