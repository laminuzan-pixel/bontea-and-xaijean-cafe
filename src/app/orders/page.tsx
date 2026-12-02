import type { Metadata } from "next";
import { connection } from "next/server";
import { db } from "@/db/client";
import { strings } from "@/lib/strings";
import { theBranch } from "@/modules/shop";
import { kioskHeaderAction } from "../kiosk-actions";
import { KioskHeader } from "../KioskHeader";
import { YourOrders } from "./YourOrders";
import "../bontea-kiosk.css";
import "./orders.css";

const k = strings.kiosk;

export const metadata: Metadata = { title: k.yourOrders };

/** "Your orders" (story 34): the Orders placed or opened on this phone, newest first. The list lives on the phone. */
export default async function YourOrdersPage() {
  await connection(); // per request, so the open status is current
  const [header, shop] = await Promise.all([kioskHeaderAction(), theBranch(db)]);
  return (
    <div className="k-root yo-page">
      <div className="k-cq">
        <KioskHeader shopName={shop.name} status={header?.status} />
        <main className="k-wrap yo-body">
          <div style={{ paddingTop: 8 }}>
            <a className="k-back" href="/">
              <svg className="k-i k-i-20" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M19 12H5 M11 6l-6 6 6 6" />
              </svg>
              {k.backToMenu}
            </a>
            <h1 className="k-title">{k.yourOrders}</h1>
            <p className="k-muted" style={{ margin: "4px 0 0", fontSize: 16 }}>
              {k.ordersIntro}
            </p>
          </div>
          <YourOrders />
          <footer className="k-foot">
            <span>{k.shopLine(shop.name, shop.address)}</span>
            <a href="/privacy">{k.privacyLink}</a>
          </footer>
        </main>
      </div>
    </div>
  );
}
