"use client";
import { useState } from "react";
import { Button } from "@/app/bontea/ds";
import { strings } from "@/lib/strings";
import { signInStaffAction } from "../actions";

const t = strings.staff;
const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

/** PIN entry: a real (hidden) password input under the dots, so a keyboard works too, plus the on-screen keypad. */
export function PinForm({ subtitle, wrong, attempt }: { subtitle: string; wrong: boolean; attempt: string }) {
  // A wrong PIN redirects back here and React keeps this state, so digits belong to the screen they were typed on.
  const [typed, setTyped] = useState({ attempt: "", pin: "" });
  const fresh = typed.attempt !== attempt;
  const value = fresh ? "" : typed.pin;
  const isWrong = wrong && fresh; // until they start the next try
  const put = (v: string) => setTyped({ attempt, pin: v.replace(/\D/g, "").slice(0, 4) });
  const digit = (n: string) => (
    <button key={n} type="button" className="sx-key" disabled={value.length >= 4} onClick={() => put(value + n)}>
      {n}
    </button>
  );
  return (
    <form action={signInStaffAction} className="sx-panel sx-pin">
      <div className="sx-pin-info">
        <div className="sx-head">
          <h1 className="sx-title">{t.signInTitle}</h1>
          <p className="sx-sub">{subtitle}</p>
        </div>
        <label className={`sx-dots${isWrong ? " is-wrong" : ""}`}>
          <span className="k-vh">{t.pin}</span>
          <input
            className="sx-pin-input"
            name="pin"
            type="password"
            inputMode="none"
            pattern="\d{4}"
            maxLength={4}
            autoComplete="off"
            autoFocus
            required
            value={value}
            onChange={(e) => put(e.target.value)}
            aria-invalid={isWrong || undefined}
            aria-describedby="sx-pin-msg"
          />
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className={`sx-dot${i < value.length ? " is-on" : ""}`} aria-hidden="true" />
          ))}
        </label>
        <p className="sx-msg" id="sx-pin-msg" role={isWrong ? "alert" : "status"}>
          {isWrong ? t.wrongPin : ""}
        </p>
      </div>
      <div className="sx-pin-entry">
        <div className="sx-keys" role="group" aria-label={t.pinKeypad}>
          {DIGITS.map(digit)}
          <button type="button" className="sx-key sx-key-word" disabled={!value} onClick={() => put("")}>
            {t.keys.clear}
          </button>
          {digit("0")}
          <button type="button" className="sx-key sx-key-word" aria-label={t.keys.deleteLabel} disabled={!value} onClick={() => put(value.slice(0, -1))}>
            {t.keys.delete}
          </button>
        </div>
        <Button type="submit" size="kiosk-lg" block disabled={value.length < 4} className="sx-go">
          {t.signIn}
        </Button>
      </div>
    </form>
  );
}
