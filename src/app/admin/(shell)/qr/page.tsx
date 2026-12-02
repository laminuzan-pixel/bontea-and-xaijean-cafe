import { headers } from "next/headers";
import QRCode from "qrcode";
import { Notice } from "@/app/bontea/ds";
import { db } from "@/db/client";
import { requireOwner } from "@/lib/auth";
import { strings } from "@/lib/strings";
import { theBranch } from "@/modules/shop";
import { I, Ic } from "../icons";
import { isLocal, kioskUrl } from "./kioskUrl";
import { PrintButton } from "./PrintButton";

const q = strings.admin.kioskQr;

/** A printable poster with the Kiosk's QR code, for the counter and tables (TASKLIST Phase 18). */
export default async function KioskQr() {
  await requireOwner();
  const h = await headers();
  const [shop, url] = [await theBranch(db), kioskUrl(process.env.SITE_URL, h.get("x-forwarded-host") ?? h.get("host"), h.get("x-forwarded-proto"))];
  const head = (
    <div className="ad-head">
      <div className="ad-head-txt">
        <h1 className="ad-title">{q.title}</h1>
        <p className="ad-sub">{q.help}</p>
      </div>
      {url && (
        <div className="ad-head-tools">
          <PrintButton label={q.print} />
        </div>
      )}
    </div>
  );
  // ad-wide-note keeps it off the printed poster.
  const links = (
    <section className="ad-card ad-wide-note" aria-labelledby="ad-links-h">
      <h2 className="ad-h2" id="ad-links-h">{q.links}</h2>
      <p className="ad-sub">{q.linksHelp}</p>
      {[
        { href: "/", label: q.kiosk, icon: I.menu },
        { href: "/staff", label: q.counter, icon: I.cash },
        { href: "/staff/board", label: q.board, icon: I.orders },
      ].map((l) => (
        <a key={l.href} href={l.href} target="_blank" rel="noopener" className="ad-sheet-item">
          <Ic d={l.icon} />
          {l.label}
        </a>
      ))}
    </section>
  );
  if (!url)
    return (
      <div className="ad-form-page ad-qrpage">
        {head}
        {links}
        <Notice tone="danger">{q.noAddress}</Notice>
      </div>
    );
  // Generated from our own URL only (no user input); "M" error correction survives a smudge or a sticker corner.
  const svg = await QRCode.toString(url, { type: "svg", errorCorrectionLevel: "M", margin: 2, color: { dark: "#141414", light: "#ffffff" } });

  return (
    <div className="ad-form-page ad-qrpage">
      {head}
      {links}
      {isLocal(url) && (
        <div className="ad-wide-note">
          <Notice tone="warning" title={q.localTitle}>
            {q.localWarning(url)}
          </Notice>
        </div>
      )}
      <article className="ad-poster" aria-label={q.poster}>
        <img className="ad-poster-logo" src="/logo.png" alt="" />
        <p className="ad-poster-shop">{shop.name}</p>
        <p className="ad-poster-scan">{q.scan}</p>
        <div className="ad-poster-qr">
          <img src={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`} alt={q.alt(url)} />
        </div>
        <p className="ad-poster-note">{q.noApp}</p>
        <svg className="ad-poster-cups" viewBox="0 0 140 40" aria-hidden="true">
          <path d="M20 8h20l-3 28H23Z M60 8h20l-3 28H63Z M100 8h20l-3 28h-14Z" fill="#eef6da" stroke="#1c723f" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="27" cy="31" r="2" fill="#17331f" />
          <circle cx="33" cy="29" r="2" fill="#17331f" />
          <circle cx="67" cy="31" r="2" fill="#17331f" />
          <circle cx="73" cy="29" r="2" fill="#17331f" />
          <circle cx="107" cy="31" r="2" fill="#17331f" />
          <circle cx="113" cy="29" r="2" fill="#17331f" />
        </svg>
      </article>
    </div>
  );
}
