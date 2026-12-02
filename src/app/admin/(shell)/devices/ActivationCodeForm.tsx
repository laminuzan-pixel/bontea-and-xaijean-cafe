"use client";
import { useEffect, useRef, useState } from "react";
import { SubmitButton } from "@/app/admin/ConfirmSubmit";
import { createActivationCodeAction } from "@/app/admin/actions";
import { TextField } from "@/app/bontea/ds";
import { strings } from "@/lib/strings";

const t = strings.admin;
const d = t.devicesPage;

// Client component so the one-time code is shown once and never lands in a URL.
export function ActivationCodeForm() {
  const [made, setMade] = useState<{ label: string; code: string } | null>(null);
  const out = useRef<HTMLOutputElement>(null);
  useEffect(() => out.current?.focus(), [made]);

  return (
    <div className="ad-card ad-addperson">
      <svg className="ad-card-ill" viewBox="0 0 120 80" aria-hidden="true">
        <circle cx="60" cy="40" r="36" fill="#eef6da" />
        <rect x="42" y="12" width="36" height="56" rx="6" fill="#ffffff" stroke="#17331f" strokeWidth="3" />
        <path d="M56 60h8" stroke="#17331f" strokeWidth="3" strokeLinecap="round" />
        <circle cx="86" cy="22" r="11" fill="#99c128" />
        <path d="M81 22h10 M86 17l5 5-5 5" stroke="#17331f" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <h2 className="ad-h2">{d.add}</h2>
      {!made ? (
        <form
          className="ad-stack"
          action={async (form) => {
            const code = await createActivationCodeAction(form);
            setMade({ label: String(form.get("label") ?? "").trim(), code });
          }}
        >
          <p className="ad-help ad-help-flush">{t.devicesHelp}</p>
          <TextField label={t.deviceLabel} name="label" placeholder={t.deviceLabelPlaceholder} maxLength={200} required />
          <SubmitButton className="bt-btn bt-btn-primary bt-btn-block">{t.generateCode}</SubmitButton>
        </form>
      ) : (
        <div className="ad-code" role="status" aria-labelledby="ad-code-h">
          <span className="ad-over" id="ad-code-h">
            {d.codeFor(made.label)}
          </span>
          <output className="ad-code-v" tabIndex={-1} ref={out}>
            {made.code.slice(0, 4)}-{made.code.slice(4)}
          </output>
          <p className="ad-help ad-help-flush">{d.codeHelp}</p>
          <button type="button" className="bt-btn bt-btn-secondary bt-btn-block" onClick={() => setMade(null)}>
            {d.done}
          </button>
        </div>
      )}
    </div>
  );
}
