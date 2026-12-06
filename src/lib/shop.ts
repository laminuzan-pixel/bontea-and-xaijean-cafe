import "server-only";
import { unstable_cache, updateTag } from "next/cache";
import { cache } from "react";
import { db } from "@/db/client";
import { bestsellers, readMenu } from "@/modules/menu";
import { getShop } from "@/modules/shop";

// The Kiosk, the POS and share previews read these from Next's data cache, so a QR scan or a link preview doesn't wake
// the database. Every server action that changes them calls shopChanged() or menuChanged(); the TTL is a backstop for
// writes made outside the app (db scripts). The deployment id keeps a cache from outliving its database: a deploy, or
// locally each server start (the in-memory database is new each time).
const scope = process.env.VERCEL_DEPLOYMENT_ID ?? `local-${process.pid}`;
const DAY_S = 24 * 60 * 60;
const SHOP = "shop";
const MENU = "menu";

/** The shop settings (details, hours, pause, Delivery Areas, payment QRs), read once per request. */
export const shopOnce = cache(unstable_cache(() => getShop(db), [scope, SHOP], { tags: [SHOP], revalidate: DAY_S }));

/** The orderable menu for the Kiosk and POS. Placement still prices and checks Sold out against the database. */
export const menuOnce = cache(unstable_cache(() => readMenu(db), [scope, MENU], { tags: [MENU], revalidate: DAY_S }));

/** Bestsellers move with sales, so an hour old is fine; menu changes (archive, Featured) refresh them at once. */
export const bestsellersOnce = cache(
  unstable_cache(() => bestsellers(db, new Date()), [scope, "bestsellers"], { tags: [MENU], revalidate: 60 * 60 }),
);

/** Call from a server action after changing shop settings or the Kiosk pause. */
export const shopChanged = () => updateTag(SHOP);

/** Call from a server action after changing the menu (Drinks, prices, Options, Sold out, photos). */
export const menuChanged = () => updateTag(MENU);
