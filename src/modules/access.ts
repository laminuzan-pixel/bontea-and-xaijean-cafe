import { randomInt } from "node:crypto";
import { and, asc, desc, eq, gt, isNull, ne, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { activationCode, owner, shift, shopDevice, staff } from "@/db/schema";
import { required, UserError } from "@/lib/errors";
import { hashSecret, randomToken, sha256, verifySecret } from "@/lib/hash";
import { signSession, verifySession } from "@/lib/session";

const OWNER_SESSION_MS = 7 * 24 * 60 * 60_000;
// Long enough for any Shift; the session also dies as soon as its Shift ends.
const STAFF_SESSION_MS = 24 * 60 * 60_000;
const ACTIVATION_CODE_MS = 15 * 60_000;
const MAX_WRONG_PINS = 5;
const LOCKOUT_MS = 5 * 60_000;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I

// ── Owner ─────────────────────────────────────────────────────────────

/** Owner session token, or null for a wrong email or password. */
export async function signInOwner(db: Db, email: string, password: string, now: Date): Promise<string | null> {
  const [row] = await db.select().from(owner).where(eq(owner.email, email.trim().toLowerCase()));
  if (!row || !(await verifySecret(password, row.passwordHash))) return null;
  return signSession("owner", row.id, new Date(now.getTime() + OWNER_SESSION_MS));
}

/** Staff sessions and tampered or expired tokens all return null. */
export function ownerFromSession(token: string | undefined, now: Date): { ownerId: number } | null {
  const ownerId = verifySession(token, "owner", now);
  return ownerId === null ? null : { ownerId };
}

// ── Shop devices ──────────────────────────────────────────────────────

/** One-time code (shown once to the Owner) that activates a Shop device within 15 minutes. */
export async function createActivationCode(db: Db, label: string, now: Date): Promise<string> {
  const code = Array.from({ length: 8 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
  await db.insert(activationCode).values({
    codeHash: sha256(code),
    label: label.trim() || "Shop device",
    expiresAt: new Date(now.getTime() + ACTIVATION_CODE_MS),
  });
  return code;
}

/** Long-lived device token for the browser to keep, or null for an unknown, used or expired code. `kiosk`: it's the Kiosk tablet. */
export async function activateDevice(db: Db, code: string, now: Date, kiosk = false): Promise<string | null> {
  const normalized = code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return db.transaction(async (tx) => {
    // Marking used in the same statement as the check makes the code single-use under races.
    const [used] = await tx
      .update(activationCode)
      .set({ usedAt: now })
      .where(
        and(
          eq(activationCode.codeHash, sha256(normalized)),
          isNull(activationCode.usedAt),
          gt(activationCode.expiresAt, now),
        ),
      )
      .returning();
    if (!used) return null;
    const token = randomToken();
    await tx.insert(shopDevice).values({ label: used.label, tokenHash: sha256(token), activatedAt: now, kiosk });
    return token;
  });
}

/** The active Shop device this token was given to. */
async function deviceByToken(db: Db, deviceToken: string) {
  const [device] = await db
    .select()
    .from(shopDevice)
    .where(and(eq(shopDevice.tokenHash, sha256(deviceToken)), eq(shopDevice.active, true)));
  return device;
}

/** Whether this token belongs to a Kiosk tablet still in use. */
export const isKioskTablet = async (db: Db, deviceToken: string) => (await deviceByToken(db, deviceToken))?.kiosk ?? false;

// ── Staff ─────────────────────────────────────────────────────────────

export type StaffSignIn = { ok: true; staffSession: string } | { ok: false; reason: "device" | "pin" | "locked" };

/**
 * PIN sign-in on an active Shop device. Starts the Staff member's Shift on this device, or resumes
 * their open one (Switch staff). Five wrong PINs lock the device for five minutes.
 */
export async function signInStaff(db: Db, deviceToken: string, pin: string, now: Date): Promise<StaffSignIn> {
  const device = await deviceByToken(db, deviceToken);
  if (!device || device.kiosk) return { ok: false, reason: "device" }; // Customers hold the Kiosk tablet, so it never opens the Staff app
  if (device.lockedUntil && device.lockedUntil > now) return { ok: false, reason: "locked" };

  // A shop has a handful of Staff, so checking each slow hash is fine. PINs are unique per active Staff (Admin enforces).
  const candidates = await db.select().from(staff).where(eq(staff.active, true));
  const matches = await Promise.all(candidates.map((s) => verifySecret(pin, s.pinHash)));
  const match = candidates.find((_, i) => matches[i]);

  if (!match) {
    const [{ failed }] = await db
      .update(shopDevice)
      .set({ failedPinCount: sql`${shopDevice.failedPinCount} + 1` })
      .where(eq(shopDevice.id, device.id))
      .returning({ failed: shopDevice.failedPinCount });
    if (failed < MAX_WRONG_PINS) return { ok: false, reason: "pin" };
    await db
      .update(shopDevice)
      .set({ failedPinCount: 0, lockedUntil: new Date(now.getTime() + LOCKOUT_MS) })
      .where(eq(shopDevice.id, device.id));
    return { ok: false, reason: "locked" };
  }

  await db.update(shopDevice).set({ failedPinCount: 0, lockedUntil: null }).where(eq(shopDevice.id, device.id));
  const [open] = await db
    .select({ id: shift.id })
    .from(shift)
    .where(and(eq(shift.staffId, match.id), eq(shift.deviceId, device.id), isNull(shift.endedAt)));
  const shiftId =
    open?.id ??
    (await db.insert(shift).values({ staffId: match.id, deviceId: device.id, startedAt: now }).returning())[0].id;
  return { ok: true, staffSession: signSession("staff", shiftId, new Date(now.getTime() + STAFF_SESSION_MS)) };
}

// ── Owner: Staff and Shop devices ─────────────────────────────────────

export async function listStaff(db: Db) {
  return db.select({ id: staff.id, name: staff.name, active: staff.active }).from(staff).orderBy(desc(staff.active), asc(staff.name));
}

/** PINs identify who is signing in, so no two active Staff may share one. */
async function checkPin(db: Db, pin: string, exceptStaffId?: number) {
  if (!/^\d{4}$/.test(pin)) throw new UserError("pinFormat");
  const others = await db
    .select({ pinHash: staff.pinHash })
    .from(staff)
    .where(and(eq(staff.active, true), exceptStaffId === undefined ? undefined : ne(staff.id, exceptStaffId)));
  const clashes = await Promise.all(others.map((s) => verifySecret(pin, s.pinHash)));
  if (clashes.includes(true)) throw new UserError("pinTaken");
}

export async function addStaff(db: Db, s: { name: string; pin: string }): Promise<number> {
  const name = required(s.name);
  await checkPin(db, s.pin);
  const [row] = await db.insert(staff).values({ name, pinHash: await hashSecret(s.pin) }).returning({ id: staff.id });
  return row.id;
}

export async function resetStaffPin(db: Db, staffId: number, pin: string) {
  await checkPin(db, pin, staffId);
  await db.update(staff).set({ pinHash: await hashSecret(pin) }).where(eq(staff.id, staffId));
}

/** Staff who leave lose access at once: their open Shift ends and their PIN stops working. */
export async function deactivateStaff(db: Db, staffId: number, now: Date) {
  await db.transaction(async (tx) => {
    await tx.update(staff).set({ active: false }).where(eq(staff.id, staffId));
    await tx.update(shift).set({ endedAt: now }).where(and(eq(shift.staffId, staffId), isNull(shift.endedAt)));
  });
}

/** Bringing someone back needs a fresh PIN: the old one may now belong to another active Staff member. */
export async function reactivateStaff(db: Db, staffId: number, pin: string) {
  await checkPin(db, pin, staffId);
  await db.update(staff).set({ active: true, pinHash: await hashSecret(pin) }).where(eq(staff.id, staffId));
}

export async function listDevices(db: Db) {
  return db
    .select({ id: shopDevice.id, label: shopDevice.label, activatedAt: shopDevice.activatedAt, active: shopDevice.active, kiosk: shopDevice.kiosk, lockedUntil: shopDevice.lockedUntil })
    .from(shopDevice)
    .orderBy(desc(shopDevice.active), asc(shopDevice.label));
}

/** A lost tablet stops working at once: Shifts on it end and its token is no longer accepted. */
export async function deactivateDevice(db: Db, deviceId: number, now: Date) {
  await db.transaction(async (tx) => {
    await tx.update(shopDevice).set({ active: false }).where(eq(shopDevice.id, deviceId));
    await tx.update(shift).set({ endedAt: now }).where(and(eq(shift.deviceId, deviceId), isNull(shift.endedAt)));
  });
}

/** The acting Staff member, recorded on every Staff action. */
export type StaffActor = { staffId: number; name: string; shiftId: number; deviceId: number };

/** Null unless the session's Shift is open, its Staff member active, and it is on the same active Shop device. */
export async function currentStaff(
  db: Db,
  staffSession: string | undefined,
  deviceToken: string | undefined,
  now: Date,
): Promise<StaffActor | null> {
  const shiftId = verifySession(staffSession, "staff", now);
  if (shiftId === null || !deviceToken) return null;
  const [row] = await db
    .select({ staffId: staff.id, name: staff.name, shiftId: shift.id, deviceId: shopDevice.id })
    .from(shift)
    .innerJoin(staff, eq(staff.id, shift.staffId))
    .innerJoin(shopDevice, eq(shopDevice.id, shift.deviceId))
    .where(
      and(
        eq(shift.id, shiftId),
        isNull(shift.endedAt),
        eq(staff.active, true),
        eq(shopDevice.active, true),
        eq(shopDevice.tokenHash, sha256(deviceToken)),
      ),
    );
  return row ?? null;
}
