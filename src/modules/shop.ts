import { asc, eq } from "drizzle-orm";
import type { Db } from "@/db";
import { branch, deliveryZone, openingHours, paymentQr, shopState } from "@/db/schema";
import { centavos, required, UserError } from "@/lib/errors";
import { randomToken } from "@/lib/hash";
import { manilaClock } from "@/lib/time";
import { IMAGE_TYPES, type Storage } from "@/storage";

const MAX_PAYMENT_QRS = 3;
const HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

export type DayHours = { opens: string; closes: string } | null;

// One Branch for now (data carries it; UI assumes one).
export async function theBranch(db: Db) {
  const [row] = await db.select().from(branch).orderBy(asc(branch.id)).limit(1);
  if (!row) throw new Error("No Branch: run the seed script first.");
  return row;
}

/** Opening-hours rows as a week indexed by weekday, times as HH:MM. */
const toWeek = (rows: { weekday: number; opens: string; closes: string }[]): DayHours[] =>
  Array.from({ length: 7 }, (_, weekday) => {
    const h = rows.find((x) => x.weekday === weekday);
    return h ? { opens: h.opens.slice(0, 5), closes: h.closes.slice(0, 5) } : null;
  });

/** Everything the Admin settings screen and the Kiosk need about the shop. */
export async function getShop(db: Db) {
  // One round trip: one Branch for now, so its state row needs no Branch id (like isKioskPaused).
  const [b, [state], hours, deliveryZones, paymentQrs] = await Promise.all([
    theBranch(db),
    db.select().from(shopState).limit(1),
    db.select().from(openingHours),
    db
      .select({ id: deliveryZone.id, name: deliveryZone.name, fee: deliveryZone.fee, minimum: deliveryZone.minimum, active: deliveryZone.active })
      .from(deliveryZone)
      .orderBy(asc(deliveryZone.name)),
    db.select().from(paymentQr).orderBy(asc(paymentQr.sort), asc(paymentQr.id)),
  ]);
  return {
    name: b.name,
    address: b.address,
    vatRegistered: b.vatRegistered,
    kioskPaused: state?.kioskPaused ?? false,
    hours: toWeek(hours),
    deliveryZones,
    paymentQrs,
  };
}

// ── Details and VAT ───────────────────────────────────────────────────

/** Shop name and branch details shown on the Kiosk and Order slips. */
export async function updateShopDetails(db: Db, d: { name: string; address: string }) {
  const b = await theBranch(db);
  await db.update(branch).set({ name: required(d.name), address: d.address.trim() }).where(eq(branch.id, b.id));
}

export async function setVatRegistered(db: Db, vatRegistered: boolean) {
  const b = await theBranch(db);
  await db.update(branch).set({ vatRegistered }).where(eq(branch.id, b.id));
}

// ── Opening hours and Kiosk pause ─────────────────────────────────────

/**
 * Replaces the week: index = weekday (0 = Sunday), null or missing = closed. A closing time earlier than the opening
 * time means after midnight (opens 16:00, closes 02:00), counted on the day it opened.
 */
export async function setOpeningHours(db: Db, week: DayHours[]) {
  for (const day of week) {
    if (day && !(HH_MM.test(day.opens) && HH_MM.test(day.closes) && day.opens !== day.closes)) throw new UserError("badHours");
  }
  await db.transaction(async (tx) => {
    await tx.delete(openingHours);
    const rows = week.flatMap((day, weekday) => (day ? [{ weekday, ...day }] : []));
    if (rows.length) await tx.insert(openingHours).values(rows);
  });
}

/** Staff flip this on the Order board; `staffId` is who did it. */
export async function setKioskPaused(db: Db, paused: boolean, staffId: number | null, now: Date) {
  const b = await theBranch(db);
  await db
    .insert(shopState)
    .values({ branchId: b.id, kioskPaused: paused, pausedByStaffId: staffId, pausedAt: now })
    .onConflictDoUpdate({ target: shopState.branchId, set: { kioskPaused: paused, pausedByStaffId: staffId, pausedAt: now } });
}

export type KioskStatus =
  | { accepting: true }
  | { accepting: false; reason: "paused" }
  | { accepting: false; reason: "closed"; nextOpening: { weekday: number; opens: string; daysAhead: number } | null };

/** Whether the Kiosk takes Orders now; when closed, when it next opens (for the closed screen). */
export async function kioskStatus(db: Db, now: Date): Promise<KioskStatus> {
  const [rows, [state]] = await Promise.all([db.select().from(openingHours), db.select().from(shopState).limit(1)]);
  return statusAt(toWeek(rows), state?.kioskPaused ?? false, now);
}

/** kioskStatus from Opening hours and the pause flag already in hand (getShop has both). */
export function statusAt(hours: DayHours[], kioskPaused: boolean, now: Date): KioskStatus {
  const { weekday, time } = manilaClock(now);
  const today = hours[weekday];
  const yesterday = hours[(weekday + 6) % 7];
  const overnight = (h: DayHours) => !!h && h.closes < h.opens;
  const open =
    (!!today && time >= today.opens && (overnight(today) || time < today.closes)) ||
    (overnight(yesterday) && time < yesterday!.closes); // still last night's hours
  if (!open) {
    for (let daysAhead = 0; daysAhead <= 7; daysAhead++) {
      const day = (weekday + daysAhead) % 7;
      const h = hours[day];
      if (h && (daysAhead > 0 || time < h.opens)) {
        return { accepting: false, reason: "closed", nextOpening: { weekday: day, opens: h.opens, daysAhead } };
      }
    }
    return { accepting: false, reason: "closed", nextOpening: null };
  }
  return kioskPaused ? { accepting: false, reason: "paused" } : { accepting: true };
}

const DAY_MS = 24 * 60 * 60_000;

/**
 * How long until the shop next opens, when it's closed by Opening hours (Infinity with no hours set).
 * Null while open or merely paused: Staff are working then.
 */
export function msUntilOpening(status: KioskStatus, now: Date): number | null {
  if (status.accepting || status.reason !== "closed") return null;
  if (!status.nextOpening) return Infinity;
  const { daysAhead, opens } = status.nextOpening;
  const [h, m] = opens.split(":").map(Number);
  const { time } = manilaClock(now);
  const sinceMidnight = (Number(time.slice(0, 2)) * 60 + Number(time.slice(3))) * 60_000 + (now.getTime() % 60_000);
  return daysAhead * DAY_MS + (h * 60 + m) * 60_000 - sinceMidnight;
}

/** Inside Opening hours and not paused. Placement re-checks this on the server. */
export const isAcceptingKioskOrders = async (db: Db, now: Date) => (await kioskStatus(db, now)).accepting;

// ── Delivery Areas ────────────────────────────────────────────────────

type ZoneInput = { name: string; fee: number; minimum: number | null };
const zoneValues = (z: ZoneInput) => ({
  name: required(z.name),
  fee: centavos(z.fee),
  minimum: z.minimum === null ? null : centavos(z.minimum),
});

export async function createDeliveryZone(db: Db, z: ZoneInput): Promise<number> {
  const [row] = await db.insert(deliveryZone).values(zoneValues(z)).returning({ id: deliveryZone.id });
  return row.id;
}

export async function updateDeliveryZone(db: Db, id: number, z: ZoneInput) {
  await db.update(deliveryZone).set(zoneValues(z)).where(eq(deliveryZone.id, id));
}

/** Zones are switched off, never deleted: past Orders point at them. */
export async function setDeliveryZoneActive(db: Db, id: number, active: boolean) {
  await db.update(deliveryZone).set({ active }).where(eq(deliveryZone.id, id));
}

// ── Payment QR codes ──────────────────────────────────────────────────

/** Presigned upload for a payment QR image (public area: Customers must see it). */
export async function paymentQrUpload(storage: Storage, contentType: string) {
  const ext = IMAGE_TYPES[contentType];
  if (!ext) throw new UserError("photoType");
  const key = `qr/${randomToken(9)}.${ext}`;
  return { key, url: await storage.presignUpload("public", key, contentType) };
}

export async function addPaymentQr(db: Db, q: { label: string; imageKey: string }): Promise<number> {
  if (!/^qr\/[\w-]+\.(jpg|png|webp)$/.test(q.imageKey)) throw new UserError("photoNotOwned");
  const label = required(q.label);
  if ((await db.$count(paymentQr)) >= MAX_PAYMENT_QRS) throw new UserError("tooManyQrs");
  const [row] = await db.insert(paymentQr).values({ label, imageKey: q.imageKey }).returning({ id: paymentQr.id });
  return row.id;
}

/** QR codes aren't referenced by Orders, so removing one deletes it and its image. */
export async function removePaymentQr(db: Db, storage: Storage, id: number) {
  const [row] = await db.delete(paymentQr).where(eq(paymentQr.id, id)).returning();
  if (row) await storage.delete("public", row.imageKey).catch((e) => console.error("QR image cleanup failed", row.imageKey, e));
}

/** Just the pause flag, for the Order board poll (getShop reads much more). */
export async function isKioskPaused(db: Db): Promise<boolean> {
  const [state] = await db.select({ paused: shopState.kioskPaused }).from(shopState).limit(1);
  return state?.paused ?? false;
}
