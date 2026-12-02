"use client";
import { strings } from "@/lib/strings";

/** Something went wrong / not found, inside a Staff page. Try again is a full reload, so server data retries too. */
export function StaffMessage({ title, body, retry }: { title: string; body: string; retry?: boolean }) {
  return (
    <section className="sa-message">
      <div className="sa-message-in" role="alert">
        <svg viewBox="0 0 180 135" aria-hidden="true">
          <circle cx="90" cy="66" r="62" fill="#f0e3cf" />
          <path d="M86 104c22-8 50-2 62 8-16 8-48 10-62-8Z" fill="#c98f55" />
          <g transform="rotate(-62 66 88)">
            <path d="M42 48h48l-5 60q-1 8-8 8H55q-7 0-8-8Z" fill="#ffffff" stroke="#17331f" strokeWidth="3" strokeLinejoin="round" />
            <path d="M38 48h56" stroke="#17331f" strokeWidth="3" strokeLinecap="round" />
            <path d="M70 48l7-22" stroke="#1c723f" strokeWidth="5" strokeLinecap="round" />
          </g>
          <g fill="#3b2a1e">
            <circle cx="112" cy="110" r="5" />
            <circle cx="126" cy="106" r="4.5" />
            <circle cx="134" cy="114" r="4" />
          </g>
        </svg>
        <h1>{title}</h1>
        <p>{body}</p>
        <div className="sa-message-row">
          {retry && (
            <button type="button" className="bt-btn bt-btn-primary" onClick={() => window.location.reload()}>
              {strings.tryAgain}
            </button>
          )}
          <a className="bt-btn bt-btn-ghost" href="/staff">
            {strings.goHome}
          </a>
        </div>
      </div>
    </section>
  );
}
