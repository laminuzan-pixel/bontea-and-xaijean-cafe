"use client";
import { useRef, useState } from "react";
import { ConfirmSubmit, SubmitButton } from "@/app/admin/ConfirmSubmit";
import { addStaffAction, deactivateStaffAction, reactivateStaffAction, resetStaffPinAction } from "@/app/admin/settings-actions";
import { TextField } from "@/app/bontea/ds";
import { errorMessage } from "@/lib/errors";
import { strings } from "@/lib/strings";

const t = strings.admin;
const p = t.staffPage;
const digits = (v: string) => v.replace(/\D/g, "").slice(0, 4);
const pinProps = { inputMode: "numeric", maxLength: 4, autoComplete: "off" } as const;

type Person = { id: number; name: string; active: boolean; onShift: boolean; sub: string };

export function PersonCard({ person: s }: { person: Person }) {
  const [mode, setMode] = useState<"idle" | "reset" | "confirm">("idle");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const resetBtn = useRef<HTMLButtonElement>(null);
  const offBtn = useRef<HTMLButtonElement>(null);
  const back = (to?: React.RefObject<HTMLButtonElement | null>) => {
    setMode("idle");
    setPin("");
    setError(null);
    if (to) requestAnimationFrame(() => to.current?.focus());
  };
  async function savePin(form: FormData) {
    const r = await (s.active ? resetStaffPinAction(s.id, form) : reactivateStaffAction(s.id, form));
    if (r.ok) back();
    else setError(errorMessage(r.error));
  }
  const pinField = (hint?: string) => (
    <TextField
      label={p.newPin}
      id={`pin-${s.id}`}
      name="pin"
      hint={hint}
      error={error ?? undefined}
      value={pin}
      onChange={(e) => {
        setPin(digits(e.target.value));
        setError(null);
      }}
      {...pinProps}
    />
  );
  const chip = !s.active ? ["ad-chip-off", p.inactive] : s.onShift ? ["ad-chip-sent", p.onShift] : ["", p.active];

  return (
    <section className={`ad-card ad-personcard${s.active ? "" : " is-off"}`} aria-label={s.name}>
      <div className="ad-person-top">
        <span className="ad-avatar ad-avatar-lg" aria-hidden="true">
          {s.name.charAt(0).toUpperCase()}
        </span>
        <span className="ad-person-txt">
          <strong>{s.name}</strong>
          <span>{s.sub}</span>
        </span>
        <span className={`ad-chip ${chip[0]}`}>{chip[1]}</span>
      </div>
      {s.active && mode === "idle" && (
        <div className="ad-person-acts">
          <button type="button" className="bt-btn bt-btn-secondary" ref={resetBtn} onClick={() => setMode("reset")}>
            {p.resetPin}
          </button>
          <button type="button" className="bt-btn bt-btn-ghost ad-danger-link" ref={offBtn} onClick={() => setMode("confirm")}>
            {p.deactivate}
            <span className="ad-vh"> {s.name}</span>
          </button>
        </div>
      )}
      {s.active && mode === "reset" && (
        <form className="ad-inline-form" action={savePin}>
          {pinField()}
          <div className="ad-confirm-row">
            <button type="button" className="bt-btn bt-btn-ghost" onClick={() => back(resetBtn)}>
              {p.cancel}
            </button>
            <SubmitButton className="bt-btn bt-btn-primary">{t.save}</SubmitButton>
          </div>
        </form>
      )}
      {s.active && mode === "confirm" && (
        <ConfirmSubmit
          title={p.deactivateTitle(s.name)}
          body={p.deactivateBody}
          keep={p.keep(s.name)}
          confirm={p.deactivate}
          onKeep={() => back(offBtn)}
          action={async () => {
            await deactivateStaffAction(s.id);
            back();
          }}
        />
      )}
      {!s.active && (
        <form className="ad-inline-form" action={savePin}>
          {pinField(p.reactivateHint)}
          <SubmitButton className="bt-btn bt-btn-secondary">
            {p.reactivate}
            <span className="ad-vh"> {s.name}</span>
          </SubmitButton>
        </form>
      )}
    </section>
  );
}

export function AddStaff() {
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<{ field: "name" | "pin"; message: string | null } | null>(null);
  async function add(form: FormData) {
    const r = await addStaffAction(form);
    if (r.ok) {
      setName("");
      setPin("");
      setError(null);
    } else setError({ field: r.error.startsWith("pin") ? "pin" : "name", message: errorMessage(r.error) });
  }
  const errorOn = (field: "name" | "pin") => (error?.field === field ? (error.message ?? undefined) : undefined);

  return (
    <form className="ad-card ad-addperson" aria-labelledby="ad-add-h" action={add}>
      <svg className="ad-card-ill" viewBox="0 0 120 80" aria-hidden="true">
        <circle cx="60" cy="40" r="36" fill="#eef6da" />
        <circle cx="60" cy="32" r="12" fill="#ffffff" stroke="#17331f" strokeWidth="3" />
        <path d="M38 66a22 22 0 0 1 44 0" fill="#ffffff" stroke="#17331f" strokeWidth="3" strokeLinecap="round" />
        <circle cx="88" cy="22" r="10" fill="#1c723f" />
        <path d="M88 17v10 M83 22h10" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
      </svg>
      <h2 className="ad-h2" id="ad-add-h">
        {p.add}
      </h2>
      <TextField label={p.name} name="name" maxLength={200} required value={name} error={errorOn("name")} onChange={(e) => setName(e.target.value)} />
      <TextField
        label={p.pin}
        name="pin"
        hint={p.pinHint}
        error={errorOn("pin")}
        value={pin}
        onChange={(e) => {
          setPin(digits(e.target.value));
          if (error?.field === "pin") setError(null);
        }}
        {...pinProps}
      />
      <SubmitButton className="bt-btn bt-btn-primary bt-btn-block">{p.add}</SubmitButton>
    </form>
  );
}
