import { ViewTransition } from "react";
import { requireOwner } from "@/lib/auth";
import { strings } from "@/lib/strings";
import { shopOnce } from "@/lib/shop";
import { AdminNav } from "./AdminNav";
import "../../bontea-kiosk.css";
import "../admin.css";
import "../admin-screens.css";
import "../shell.css";

const t = strings.admin;

/** The Admin frame (canvas Admin, C · Shop Home): header, nav (pill or dock) and the scrolling page. Pages render inside .ad-page. */
export default async function AdminShell({ children }: { children: React.ReactNode }) {
  await requireOwner();
  const shop = await shopOnce();
  return (
    <div className="k-root ad ad-c">
      <div className="k-cq">
        <div className="ad-app">
          <header className="ad-top">
            <img className="ad-logo" src="/logo.png" alt="" width={44} height={44} />
            <span className="ad-top-txt">
              <strong>{shop.name}</strong>
              <span>{t.home}</span>
            </span>
            <img className="ad-logo" src="/logo-xaijean.png" alt="" width={44} height={44} />
            <span className="ad-owner">
              <span className="ad-avatar" aria-hidden="true">
                {t.shell.ownerInitial}
              </span>
              <span className="ad-owner-name">{t.shell.owner}</span>
            </span>
          </header>
          <AdminNav />
          <main className="ad-main">
            <div className="ad-page">
              <ViewTransition>{children}</ViewTransition>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
