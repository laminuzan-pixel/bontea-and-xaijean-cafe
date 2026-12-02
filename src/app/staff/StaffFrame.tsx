import { strings } from "@/lib/strings";
import "../bontea-kiosk.css";
import "./staff.css";

/** The dark frame for getting in (activate, PIN) and its errors: the brand band, then a light sheet. */
export function StaffGate({ shopName, children }: { shopName?: string; children: React.ReactNode }) {
  return (
    <div className="k-root sa sx">
      <div className="k-cq">
        <div className="sx-gate">
          <header className="sx-band">
            <img src="/logo.png" alt="" width={64} height={64} />
            <div className="sx-band-txt">
              {shopName && <strong>{shopName}</strong>}
              <span>{strings.staff.tabs.label}</span>
            </div>
            <svg className="sx-band-art" viewBox="0 0 64 136" aria-hidden="true">
              <g fill="#ffffff" opacity="0.2">
                <circle cx="22" cy="12" r="4" />
                <circle cx="42" cy="24" r="3" />
                <circle cx="27" cy="36" r="2.5" />
              </g>
              <path d="M15 94H49L46 126Q45.6 130 41 130H23Q18.4 130 18 126Z" fill="#99c128" opacity="0.28" />
              <g fill="#ffffff" opacity="0.4">
                <circle cx="24" cy="123" r="3.6" />
                <circle cx="32" cy="124" r="3.6" />
                <circle cx="40" cy="123" r="3.6" />
                <circle cx="28" cy="116" r="3.4" />
                <circle cx="36" cy="116" r="3.4" />
              </g>
              <g fill="none" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity="0.4">
                <path d="M12 64H52L46 126Q45.6 130 41 130H23Q18.4 130 18 126Z" />
                <path d="M8 64H56" />
                <path d="M36 64 43 44" />
              </g>
            </svg>
          </header>
          <main className="sx-sheet">{children}</main>
        </div>
      </div>
    </div>
  );
}

/** A stop screen on the gate: illustration, the message (announced), one way on. */
export function GateStop({ art, title, body, action }: { art: React.ReactNode; title: string; body: string; action: React.ReactNode }) {
  return (
    <div className="sx-panel sx-stop">
      {art}
      <div className="sx-head" role="alert">
        <h1 className="sx-title">{title}</h1>
        <p className="sx-sub">{body}</p>
      </div>
      {action}
    </div>
  );
}
