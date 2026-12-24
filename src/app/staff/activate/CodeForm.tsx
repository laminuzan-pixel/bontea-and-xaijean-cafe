"use client";
import { useState } from "react";
import { Button, Notice } from "@/app/bontea/ds";
import { errorMessage } from "@/lib/errors";
import { strings } from "@/lib/strings";
import { activateDeviceAction } from "../actions";

const t = strings.staff;
// Codes are 8 letters and numbers; the server ignores case and the dash.
const tidy = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8).replace(/^(.{4})(.+)$/, "$1-$2");

export function CodeForm({ error, attempt }: { error?: string; attempt: string }) {
  // A bad code redirects back here and React keeps the typed code; the warning shows until it is changed.
  const [typed, setTyped] = useState({ attempt: "", code: "" });
  const complete = typed.code.replace("-", "").length === 8;
  return (
    <form action={activateDeviceAction} className="sx-panel">
      <svg className="sx-ill" viewBox="0 0 160 120" aria-hidden="true">
        <circle cx="80" cy="62" r="56" fill="#e5f0e3" />
        <rect x="36" y="22" width="88" height="70" rx="10" fill="#ffffff" stroke="#17331f" strokeWidth="3" />
        <path d="M64 106h32 M80 92v14" fill="none" stroke="#17331f" strokeWidth="3" strokeLinecap="round" />
        <circle cx="69" cy="57" r="11" fill="none" stroke="#1c723f" strokeWidth="4" />
        <path d="M80 57h24 M96 57v9 M104 57v6" fill="none" stroke="#1c723f" strokeWidth="4" strokeLinecap="round" />
        <circle cx="124" cy="24" r="11" fill="#99c128" />
        <path d="M119 24l4 4 7-8" fill="none" stroke="#17331f" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="sx-head">
        <h1 className="sx-title">{t.activateTitle}</h1>
        <p className="sx-sub">{t.activateHelp}</p>
      </div>
      {error && typed.attempt !== attempt && (
        <Notice tone="danger" title={t.badCode}>
          {errorMessage(error) ?? t.badCodeBody}
        </Notice>
      )}
      <label className="sx-field">
        <span>{t.code}</span>
        <input
          className="sx-code"
          name="code"
          value={typed.code}
          onChange={(e) => setTyped({ attempt, code: tidy(e.target.value) })}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          required
          aria-describedby="sx-code-hint"
        />
        <span className="sx-hint" id="sx-code-hint">
          {t.codeHint}
        </span>
      </label>
      <Button type="submit" size="kiosk-lg" block disabled={!complete}>
        {t.activate}
      </Button>
      <div className="sx-field">
        <Button type="submit" name="kiosk" value="1" variant="secondary" size="kiosk-lg" block disabled={!complete} aria-describedby="sx-kiosk-hint">
          {t.useAsKiosk}
        </Button>
        <span className="sx-hint" id="sx-kiosk-hint">
          {t.useAsKioskHint}
        </span>
      </div>
      <p className="sx-owner">{t.ownerHint}</p>
    </form>
  );
}
