import { Fragment } from "react";
import { strings } from "@/lib/strings";

export const ReceiptIcon = () => (
  <svg className="k-i k-i-20" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z M9 8h6 M9 12h6 M9 16h3" />
  </svg>
);

/**
 * The Kiosk's top bar: logo, shop name with open status, and Your orders. Name and status are left out when unknown (the error page). Needs bontea-kiosk.css.
 * `children`: the Menu's search, between the brand and the tools. `tablet`: no links on the shop's Kiosk tablet, which must not reload (KioskTablet) or show one Customer's Orders to the next.
 */
export function KioskHeader({ shopName, status, children, tablet }: { shopName?: string; status?: { text: string; open: boolean }; children?: React.ReactNode; tablet?: boolean }) {
  const Brand = tablet ? "div" : "a";
  return (
    <header className="kb-top">
      <div className="k-wrap kb-top-in">
        <Brand className="kb-brand" href={tablet ? undefined : "/"}>
          <img src="/logo.png" alt={shopName ? "" : strings.backToMenu} width={44} height={44} />
          {shopName && (
            <span className="kb-name">
              <span className="kb-shop">{shopName}</span>
              {status && (
                <span className="kb-meta">
                  <span className={status.open ? "kb-dot" : "kb-dot kb-dot-off"} aria-hidden="true" />
                  <span className="kb-meta-t">
                    {/* each part stays whole: a long status ("Online orders paused") puts the address on its own line, never cut */}
                    {status.text.split(" · ").map((part, i) => (
                      <Fragment key={i}>
                        {i > 0 && " · "}
                        <span className="kb-meta-p">{part}</span>
                      </Fragment>
                    ))}
                  </span>
                </span>
              )}
            </span>
          )}
          <img src="/logo-xaijean.png" alt="" width={44} height={44} />
        </Brand>
        {children}
        {!tablet && (
          <div className="kb-tools">
            <a className="k-pill" href="/orders" aria-label={strings.kiosk.yourOrders}>
              <ReceiptIcon />
              <span className="kb-pill-label">{strings.kiosk.yourOrders}</span>
            </a>
          </div>
        )}
      </div>
    </header>
  );
}
