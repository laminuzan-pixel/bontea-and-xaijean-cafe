import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/db/client";
import { orderByToken } from "@/modules/ordering";
import { theBranch } from "@/modules/shop";
import { kioskHeaderAction } from "../../kiosk-actions";
import { customerView } from "../customerView";
import { OrderTracker } from "./OrderTracker";
import "../../bontea-kiosk.css";
import "../tracker.css";

// Addressed by an unguessable public token, not the Order number. Keep it out of search engines.
export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };

export default async function OrderPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [o, shop, header] = await Promise.all([orderByToken(db, token), theBranch(db), kioskHeaderAction()]);
  if (!o) notFound();
  return <OrderTracker initial={customerView(o)} shopName={shop.name} shopAddress={shop.address} header={header} />;
}
