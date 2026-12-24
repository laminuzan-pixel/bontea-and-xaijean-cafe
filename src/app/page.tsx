import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { onKioskTablet } from "@/lib/auth";
import { bestsellersOnce, menuOnce, shopOnce } from "@/lib/shop";
import { strings } from "@/lib/strings";
import { clock12 } from "@/lib/time";
import { msUntilOpening, statusAt, type KioskStatus } from "@/modules/shop";
import { objectStorage } from "@/storage/s3";
import { KioskApp, type KioskData } from "./kiosk/KioskApp";
import { KioskTablet } from "./kiosk/KioskTablet";
import { KioskHeader } from "./KioskHeader";
import "./bontea-kiosk.css";

const k = strings.kiosk;

// What Messenger and other apps show for the Kiosk link or QR code. The share image is ./opengraph-image.
export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const { name, deliveryZones } = await shopOnce();
  const description = k.metaDescription(name, deliveryZones.some((z) => z.active));
  return {
    title: name,
    description,
    openGraph: { title: name, description, type: "website", siteName: name, locale: "en_PH" },
    twitter: { card: "summary_large_image", title: name, description },
    // Lets the counter tablet "Install app" and open the Kiosk full screen, like the Staff app.
    manifest: "/kiosk.webmanifest",
  };
}

// Kiosk (public): the Customer's phone, or the shop's Kiosk tablet. Rendered per request so hours, pause and Sold out are current.
export default async function Kiosk() {
  await connection();
  // All cached (see lib/shop): a scan while closed reads no menu, and usually nothing from the database at all.
  const [shop, tablet] = await Promise.all([shopOnce(), onKioskTablet()]);
  const now = new Date();
  const status = statusAt(shop.hours, shop.kioskPaused, now);
  const closed = status.accepting ? null : <KioskClosed shopName={shop.name} address={shop.address} status={status} tablet={tablet} />;
  if (!tablet && closed) return closed;
  if (!tablet)
    return (
      <Suspense>
        <KioskApp {...(await kioskData(shop))} />
      </Suspense>
    );
  // No Delivery or QR transfer: these Customers are in the shop, and their Payment proof would be on their own phone.
  const data = closed ? null : { ...(await kioskData(shop)), zones: [], qrs: [] };
  return (
    <Suspense>
      <KioskTablet data={data} closed={closed} untilOpenMs={msUntilOpening(status, now)} />
    </Suspense>
  );
}

async function kioskData(shop: Awaited<ReturnType<typeof shopOnce>>): Promise<KioskData> {
  const [menu, bestsellerIds] = await Promise.all([menuOnce(), bestsellersOnce()]);
  const url = (key: string | null) => (key ? objectStorage.publicUrl(key) : null);
  return {
    shopName: shop.name,
    shopAddress: shop.address,
    categories: menu.categories.map((c) => ({ ...c, drinks: c.drinks.map((d) => ({ ...d, photoUrl: url(d.photoKey) })) })),
    bestsellerIds,
    zones: shop.deliveryZones.filter((z) => z.active),
    qrs: shop.paymentQrs.map((q) => ({ id: q.id, label: q.label, url: objectStorage.publicUrl(q.imageKey) })),
  };
}

function KioskClosed({ shopName, address, status, tablet }: { shopName: string; address: string; status: Exclude<KioskStatus, { accepting: true }>; tablet: boolean }) {
  const paused = status.reason === "paused";
  let body: string = tablet ? k.tablet.pausedBody : k.pausedBody;
  if (status.reason === "closed") {
    const next = status.nextOpening;
    const when = !next ? null : next.daysAhead === 0 ? "today" : next.daysAhead === 1 ? "tomorrow" : strings.admin.settings.weekdays[next.weekday];
    body = next && when ? k.opensAt(when, clock12(next.opens)) : k.closedNoHours;
  }
  return (
    <div className="k-root">
      <div className="k-cq">
        <KioskHeader shopName={shopName} status={{ text: k.withAddress(paused ? k.pausedNow : k.closedNow, address), open: false }} tablet={tablet} />
        <main className="k-wrap cl-body">
          <div className="cl-card k-card">
            {paused ? <PausedArt /> : <ClosedArt />}
            <h1 className="cl-h">{paused ? k.pausedTitle : k.closedTitle}</h1>
            <p className="k-body-lg k-muted" style={{ maxWidth: "40ch" }}>
              {body}
            </p>
            {!tablet && (
              <>
                {paused && (
                  <a className="bt-btn bt-btn-primary bt-btn-kiosk" href="/">
                    {k.checkAgain}
                  </a>
                )}
                <p className="k-muted" style={{ margin: "8px 0 0", fontSize: 15 }}>
                  {k.alreadyOrdered}
                </p>
                <a className="bt-btn bt-btn-secondary bt-btn-kiosk" href="/orders">
                  {k.yourOrders}
                </a>
              </>
            )}
          </div>
          {!tablet && (
            <footer className="k-foot" style={{ width: "100%", maxWidth: 560, justifyContent: "center" }}>
              <a href="/privacy">{k.privacyLink}</a>
            </footer>
          )}
        </main>
      </div>
    </div>
  );
}

const ClosedArt = () => (
  <svg className="cl-art" viewBox="0 0 220 170" aria-hidden="true">
    <ellipse cx="110" cy="158" rx="86" ry="8" fill="#f2f4ec" />
    <circle cx="110" cy="86" r="70" fill="#e5f0e3" />
    <path d="M168 30a20 20 0 1 0 22 26a16 16 0 0 1-22-26Z" fill="#fff0cc" stroke="#8a5300" strokeWidth="2" strokeLinejoin="round" />
    <path d="M150 22v6 M147 25h6 M196 78v5 M193.5 80.5h5" stroke="#8a5300" strokeWidth="2" strokeLinecap="round" />
    <path d="M84 76 110 50 136 76" fill="none" stroke="#17331f" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="110" cy="48" r="4" fill="#17331f" />
    <rect x="62" y="74" width="96" height="50" rx="12" fill="#ffffff" stroke="#17331f" strokeWidth="2.5" />
    <text x="110" y="106" textAnchor="middle" style={{ fontFamily: "var(--font-display)" }} fontWeight="700" fontSize="20" fill="#17331f">
      {k.closedSign}
    </text>
  </svg>
);

const PausedArt = () => (
  <svg className="cl-art" viewBox="0 0 220 170" aria-hidden="true">
    <ellipse cx="110" cy="158" rx="86" ry="8" fill="#f2f4ec" />
    <circle cx="110" cy="86" r="70" fill="#f0e3cf" />
    <path d="M92 30c-5 6 5 10 0 16 M110 26c-5 6 5 10 0 16 M128 30c-5 6 5 10 0 16" fill="none" stroke="#7d8d78" strokeWidth="2.5" strokeLinecap="round" />
    <path d="M74 58h72l-7 84a8 8 0 0 1-8 7H89a8 8 0 0 1-8-7Z" fill="#ffffff" stroke="#17331f" strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M70 58h80" stroke="#17331f" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="96" cy="130" r="5" fill="#3b2a1e" />
    <circle cx="110" cy="134" r="5" fill="#3b2a1e" />
    <circle cx="124" cy="130" r="5" fill="#3b2a1e" />
    <circle cx="160" cy="112" r="24" fill="#ffffff" stroke="#1c723f" strokeWidth="2.5" />
    <path d="M160 98v14l9 6" fill="none" stroke="#1c723f" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
