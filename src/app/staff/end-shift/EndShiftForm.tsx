"use client";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/app/bontea/ds";
import { errorMessage } from "@/lib/errors";
import { formatPeso, parsePeso } from "@/lib/money";
import { strings } from "@/lib/strings";
import { clock12, manilaClock } from "@/lib/time";
import type { ShiftSummary } from "@/modules/shifts";
import { leaveAnimation } from "@/app/leaveAnimation";
import { GateStop } from "../StaffFrame";
import { endShiftAction } from "../pos-actions";

const t = strings.staff;
const e = t.endShift;
const time = (d: Date) => clock12(manilaClock(d).time);
const AMOUNT = /^\d+(\.\d{1,2})?$/;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0"];

/** Blind count: Staff enter what they counted first; the summary then shows expected cash and the difference. */
export function EndShiftForm({ staffName, shopName }: { staffName: string; shopName: string }) {
  const [counted, setCounted] = useState("");
  const [bad, setBad] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [edited, setEdited] = useState(false);
  const [result, action, pending] = useActionState(async (prev: unknown, form: FormData) => {
    const r = await endShiftAction(prev, form);
    setConfirming(false);
    setEdited(false);
    return r;
  }, null);
  const formId = useId();
  const type = (v: string) => {
    setCounted(v.replace(/[^\d.]/g, "").slice(0, 10));
    setBad(false);
    setEdited(true);
  };
  const ask = () => (AMOUNT.test(counted) ? setConfirming(true) : setBad(true));
  const countedStr = AMOUNT.test(counted) ? formatPeso(parsePeso(counted)!) : "";
  const failed = result && !result.ok ? result.error : null;
  const message = bad ? strings.errors.badCount : failed && !edited ? errorMessage(failed) : null;

  return (
    <div className="k-root sa sx">
      <div className="k-cq">
        <div className="sx-app">
          <header className="sx-top">
            <img src="/logo.png" alt="" width={44} height={44} />
            <span className="sx-top-txt">
              <strong>{shopName}</strong>
              <span>{t.tabs.label}</span>
            </span>
            <img className="sx-top-xj" src="/logo-xaijean.png" alt="" width={44} height={44} />
            <span className="sx-person">
              <span className="sx-avatar" aria-hidden="true">
                {staffName.trim().charAt(0).toUpperCase()}
              </span>
              <span>{t.signedInAs(staffName)}</span>
            </span>
          </header>
          <main className="sx-page">
            {result?.ok ? (
              <Summary s={result.value} />
            ) : failed === "shiftEnded" ? (
              <GateStop
                art={<ClockArt />}
                title={e.ended}
                body={e.endedBody}
                action={
                  <a className="bt-btn bt-btn-primary bt-btn-kiosk" href="/staff/sign-in">
                    {t.signInTitle}
                  </a>
                }
              />
            ) : (
              <div className="sx-shift">
                <section className="sx-intro" aria-labelledby="sx-end-h">
                  <a className="sx-back" href="/staff">
                    <svg className="k-i k-i-20" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M19 12H5 M11 6l-6 6 6 6" />
                    </svg>
                    {e.back}
                  </a>
                  <h1 className="sx-title" id="sx-end-h">
                    {e.title}
                  </h1>
                  <p className="sx-sub">{e.help}</p>
                  <svg className="sx-ill sx-wide-only" viewBox="0 0 160 120" aria-hidden="true">
                    <circle cx="80" cy="62" r="56" fill="#e5f0e3" />
                    <rect x="28" y="60" width="104" height="38" rx="8" fill="#ffffff" stroke="#17331f" strokeWidth="3" />
                    <path d="M68 79h24" stroke="#17331f" strokeWidth="3" strokeLinecap="round" />
                    <rect x="44" y="26" width="72" height="34" rx="5" fill="#ffffff" stroke="#1c723f" strokeWidth="3" transform="rotate(-6 80 43)" />
                    <circle cx="80" cy="42" r="10" fill="#99c128" />
                  </svg>
                </section>
                <form
                  id={formId}
                  className="sx-count"
                  aria-label={e.countLabel}
                  action={action}
                  onSubmit={(ev) => {
                    // An ended Shift can't be reopened, so the count is confirmed first; only the dialog's button submits.
                    if (!confirming) {
                      ev.preventDefault();
                      ask();
                    }
                  }}
                >
                  <label className="sx-field">
                    <span>{e.counted}</span>
                    <span className="sx-money">
                      <span aria-hidden="true">₱</span>
                      <input
                        name="counted"
                        value={counted}
                        onChange={(ev) => type(ev.target.value)}
                        inputMode="decimal"
                        autoComplete="off"
                        aria-invalid={!!message || undefined}
                        aria-describedby="sx-count-msg"
                      />
                    </span>
                  </label>
                  <p className="sx-msg" id="sx-count-msg" role={message ? "alert" : "status"}>
                    {message}
                  </p>
                  <div className="sx-keys sx-keys-money" role="group" aria-label={e.keypad}>
                    {KEYS.map((k) => (
                      <button key={k} type="button" className="sx-key" aria-label={k === "." ? t.keys.decimal : undefined} onClick={() => type(counted + k)}>
                        {k}
                      </button>
                    ))}
                    <button type="button" className="sx-key sx-key-word" aria-label={t.keys.deleteLabel} onClick={() => type(counted.slice(0, -1))}>
                      {t.keys.delete}
                    </button>
                  </div>
                  <Button type="submit" size="kiosk-lg" block disabled={!counted}>
                    {e.submit}
                  </Button>
                </form>
              </div>
            )}
          </main>
        </div>
      </div>
      {confirming && (
        <Confirm title={e.confirm(countedStr)} formId={formId} pending={pending} onCancel={() => setConfirming(false)} />
      )}
    </div>
  );
}

/** On-page confirm (never window.confirm). Focus goes to the heading, back to the opener on close; Escape closes. */
function Confirm({ title, formId, pending, onCancel }: { title: string; formId: string; pending: boolean; onCancel: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    heading.current?.focus({ preventScroll: true });
    return () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div ref={leaveAnimation} className="k-ovl sa-ovl" role="dialog" aria-modal="true" aria-labelledby="sx-confirm-h" onKeyDown={(ev) => ev.key === "Escape" && !pending && onCancel()}>
      <button type="button" className="k-scrim" aria-label={e.keepCounting} tabIndex={-1} onClick={() => !pending && onCancel()} />
      <div className="sa-dialog">
        <div className="sa-dlg-head">
          <h2 className="k-h2" id="sx-confirm-h" tabIndex={-1} ref={heading}>
            {title}
          </h2>
        </div>
        <div className="sa-dlg-body">
          <p className="k-muted sa-p">{e.confirmBody}</p>
          <div className="sa-dlg-row">
            <Button variant="ghost" disabled={pending} onClick={onCancel}>
              {e.keepCounting}
            </Button>
            {/* Submits the count form from outside it */}
            <Button type="submit" form={formId} disabled={pending}>
              {e.submit}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Summary({ s }: { s: ShiftSummary }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  const d = s.difference;
  const [cls, icon, text] =
    d === 0
      ? ["is-exact", "M19 33l9 9 18-20", e.exact]
      : d > 0
        ? ["is-over", "M32 46V18 M21 29l11-11 11 11", `${formatPeso(d)} ${e.over}`]
        : ["is-short", "M32 18v28 M21 35l11 11 11-11", `${formatPeso(-d)} ${e.short}`];
  return (
    <div className="sx-shift">
      <section className="sx-intro" aria-labelledby="sx-sum-h">
        <h1 className="sx-title" id="sx-sum-h" tabIndex={-1} ref={heading}>
          {e.summary}
        </h1>
        <p className="sx-sub">{e.who(s.staffName, time(s.startedAt), time(s.endedAt))}</p>
        <div className={`sx-diff ${cls}`} role="status">
          <svg viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="28" fill="#ffffff" />
            <path d={icon} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>
            <span className="k-over">{e.difference}</span>
            <strong>{text}</strong>
          </span>
        </div>
      </section>
      <section className="sx-count" aria-label={e.totalsLabel}>
        <dl className="sx-totals">
          <div>
            <dt>{e.orders}</dt>
            <dd>{s.orders}</dd>
          </div>
          <div>
            <dt>{e.cashSales}</dt>
            <dd>{formatPeso(s.cashSales)}</dd>
          </div>
          <div>
            <dt>{e.cashRefunds}</dt>
            <dd>{s.cashRefunds ? "−" : ""}{formatPeso(s.cashRefunds)}</dd>
          </div>
          <div className="sx-totals-key">
            <dt>{e.expected}</dt>
            <dd>{formatPeso(s.expectedCash)}</dd>
          </div>
          <div className="sx-totals-key">
            <dt>{e.countedCash}</dt>
            <dd>{formatPeso(s.countedCash)}</dd>
          </div>
        </dl>
        <a className="bt-btn bt-btn-primary bt-btn-kiosk-lg bt-btn-block" href="/staff/sign-in">
          {e.done}
        </a>
      </section>
    </div>
  );
}

const ClockArt = () => (
  <svg className="sx-ill" viewBox="0 0 160 120" aria-hidden="true">
    <circle cx="80" cy="62" r="56" fill="#fff0cc" />
    <circle cx="80" cy="62" r="32" fill="#ffffff" stroke="#17331f" strokeWidth="3" />
    <path d="M80 42v20l14 10" fill="none" stroke="#8a5300" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
