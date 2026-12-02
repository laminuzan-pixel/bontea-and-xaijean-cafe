import { strings } from "@/lib/strings";
import { KioskHeader, ReceiptIcon } from "./KioskHeader";
import "./bontea-kiosk.css";
import "./shared.css";

type Props = {
  kind: "missing" | "error";
  title: string;
  body: string;
  actions: React.ReactNode;
  header?: React.ComponentProps<typeof KioskHeader>;
};

/** Page not found and Something went wrong for Customers: the Kiosk frame, a picture, and the way back to the menu and Your orders. */
export function CustomerNotice({ kind, title, body, actions, header }: Props) {
  return (
    <div className="k-root">
      <div className="k-cq">
        <KioskHeader {...header} />
        <main className="k-wrap cl-body">
          <div className="cl-card k-card" role={kind === "error" ? "alert" : undefined}>
            {kind === "missing" ? <MissingArt /> : <SpilledArt />}
            <h1 className="cl-h">{title}</h1>
            <p className="k-body-lg k-muted sh-body">{body}</p>
            <div className="sh-actions">{actions}</div>
            <div className="sh-hint">
              <ReceiptIcon />
              <p>
                {strings.ordersHint} <a href="/orders">{strings.kiosk.yourOrders}</a>
              </p>
            </div>
          </div>
          <footer className="k-foot" style={{ width: "100%", maxWidth: 560, justifyContent: "center" }}>
            <a href="/privacy">{strings.kiosk.privacyLink}</a>
          </footer>
        </main>
      </div>
    </div>
  );
}

const MissingArt = () => (
  <svg className="cl-art" viewBox="0 0 220 170" aria-hidden="true">
    <ellipse cx="110" cy="158" rx="86" ry="8" fill="#f2f4ec" />
    <circle cx="110" cy="86" r="70" fill="#eef6da" />
    <path d="M70 60h60l-6 76a8 8 0 0 1-8 7H84a8 8 0 0 1-8-7Z" fill="#ffffff" stroke="#17331f" strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M66 60h68" stroke="#17331f" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M104 60l10-34" stroke="#1c723f" strokeWidth="5" strokeLinecap="round" />
    <path d="M84 104h32" stroke="#e3e8dc" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="4 6" />
    <circle cx="150" cy="104" r="22" fill="#ffffff" stroke="#1c723f" strokeWidth="5" />
    <path d="M166 120l18 18" stroke="#1c723f" strokeWidth="7" strokeLinecap="round" />
    <path d="M144 98a8 8 0 1 1 9 8v4" fill="none" stroke="#17331f" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="153" cy="116" r="1.8" fill="#17331f" />
  </svg>
);

const SpilledArt = () => (
  <svg className="cl-art" viewBox="0 0 220 170" aria-hidden="true">
    <ellipse cx="110" cy="158" rx="86" ry="8" fill="#f2f4ec" />
    <circle cx="110" cy="86" r="70" fill="#fff0cc" />
    <g transform="rotate(-62 98 112)">
      <path d="M70 72h56l-6 70a8 8 0 0 1-8 7H84a8 8 0 0 1-8-7Z" fill="#ffffff" stroke="#17331f" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M66 72h64" stroke="#17331f" strokeWidth="2.5" strokeLinecap="round" />
    </g>
    <path d="M128 132c10-2 26 0 40 6c6 3 4 9-4 10c-14 1-28-2-40-6Z" fill="#f0e3cf" />
    <circle cx="146" cy="140" r="5" fill="#3b2a1e" />
    <circle cx="160" cy="143" r="5" fill="#3b2a1e" />
    <circle cx="172" cy="138" r="5" fill="#3b2a1e" />
    <path d="M150 50l6-12 M164 58l12-6 M168 74h12" stroke="#8a5300" strokeWidth="3" strokeLinecap="round" />
  </svg>
);
