import type { Metadata } from "next";
import { db } from "@/db/client";
import { strings } from "@/lib/strings";
import { theBranch } from "@/modules/shop";
import { kioskHeaderAction } from "../kiosk-actions";
import { KioskHeader } from "../KioskHeader";
import "../bontea-kiosk.css";

const t = strings.privacyNotice;

export const metadata: Metadata = { title: t.title };
export const dynamic = "force-dynamic"; // the shop name and address live in the database

const BackIcon = () => (
  <svg className="k-i k-i-20" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M19 12H5 M11 6l-6 6 6 6" />
  </svg>
);

/** The full privacy notice behind the one-line notice at checkout (Data Privacy Act). Describes what the app actually does. */
export default async function Privacy() {
  const [shop, header] = await Promise.all([theBranch(db), kioskHeaderAction()]);
  return (
    <div className="k-root">
      <div className="k-cq">
        <KioskHeader shopName={shop.name} status={header?.status} />
        <div className="k-wrap" style={{ paddingTop: 8, paddingBottom: 20 }}>
          <a className="k-back" href="/">
            <BackIcon />
            {t.back}
          </a>
        </div>
        <div className="k-wrap pv-body">
          <nav className="pv-toc" aria-label={t.onThisPage}>
            <p className="k-over" style={{ margin: "0 0 8px 12px" }}>
              {t.onThisPage}
            </p>
            {t.sections.map((s, i) => (
              <a key={s.heading} href={`#pv-${i}`}>
                {s.heading}
              </a>
            ))}
          </nav>
          <main className="pv-doc">
            <div>
              <h1 className="k-title" style={{ fontSize: 36, lineHeight: "42px" }}>
                {t.title}
              </h1>
              <p className="k-body-lg k-muted" style={{ marginTop: 12 }}>
                {t.intro(shop.name, shop.address)}
              </p>
            </div>
            {t.sections.map((s, i) => (
              <section key={s.heading} className="k-card pv-sec" id={`pv-${i}`} aria-labelledby={`pv-${i}-h`}>
                <h2 className="k-h2" id={`pv-${i}-h`}>
                  {s.heading}
                </h2>
                <ul>
                  {s.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            ))}
            <a className="bt-btn bt-btn-secondary bt-btn-kiosk" href="/" style={{ alignSelf: "flex-start" }}>
              {t.back}
            </a>
          </main>
        </div>
      </div>
    </div>
  );
}
