import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { fakeClock, minutes, testDb } from "../../test/harness";
import type { Db } from "@/db";
import { owner, shift, shopDevice, staff } from "@/db/schema";
import { hashSecret } from "@/lib/hash";
import {
  activateDevice,
  createActivationCode,
  currentStaff,
  ownerFromSession,
  signInOwner,
  signInStaff,
} from "./access";
import * as access from "./access";

let db: Db;
let clock: ReturnType<typeof fakeClock>;

beforeEach(async () => {
  db = await testDb();
  clock = fakeClock();
});

async function addStaff(name: string, pin: string) {
  const [row] = await db.insert(staff).values({ name, pinHash: await hashSecret(pin) }).returning();
  return row;
}

async function activatedDevice(label = "Counter tablet") {
  const code = await createActivationCode(db, label, clock.now());
  return (await activateDevice(db, code, clock.now()))!;
}

async function staffSession(deviceToken: string, pin: string) {
  const result = await signInStaff(db, deviceToken, pin, clock.now());
  if (!result.ok) throw new Error(`sign-in failed: ${result.reason}`);
  return result.staffSession;
}

describe("Owner sign-in", () => {
  beforeEach(async () => {
    await db.insert(owner).values({ email: "owner@example.com", passwordHash: await hashSecret("correct horse") });
  });

  it("gives an Owner session only for the right email and password", async () => {
    const token = await signInOwner(db, "Owner@Example.com ", "correct horse", clock.now());
    expect(ownerFromSession(token!, clock.now())).toEqual({ ownerId: expect.any(Number) });

    expect(await signInOwner(db, "owner@example.com", "wrong", clock.now())).toBeNull();
    expect(await signInOwner(db, "someone@example.com", "correct horse", clock.now())).toBeNull();
  });

  it("expires the Owner session after 7 days", async () => {
    const token = (await signInOwner(db, "owner@example.com", "correct horse", clock.now()))!;
    clock.advance(minutes(7 * 24 * 60 + 1));
    expect(ownerFromSession(token, clock.now())).toBeNull();
  });

  it("rejects tampered tokens and Staff sessions on Admin", async () => {
    const ownerToken = (await signInOwner(db, "owner@example.com", "correct horse", clock.now()))!;
    expect(ownerFromSession(ownerToken.slice(0, -2) + "xx", clock.now())).toBeNull();
    expect(ownerFromSession(undefined, clock.now())).toBeNull();

    await addStaff("Ana", "1234");
    const deviceToken = await activatedDevice();
    const staffToken = await staffSession(deviceToken, "1234");
    expect(ownerFromSession(staffToken, clock.now())).toBeNull();
  });
});

describe("Shop device activation", () => {
  it("turns a one-time code into a device token, once", async () => {
    const code = await createActivationCode(db, "Bar tablet", clock.now());
    const token = await activateDevice(db, code.toLowerCase(), clock.now());
    expect(token).toEqual(expect.any(String));
    expect(await activateDevice(db, code, clock.now())).toBeNull();

    const [device] = await db.select().from(shopDevice);
    expect(device).toMatchObject({ label: "Bar tablet", active: true });
  });

  it("sets up the Kiosk tablet: it never takes a PIN, and stops being one once deactivated", async () => {
    await addStaff("Ana", "1234");
    const code = await createActivationCode(db, "Kiosk", clock.now());
    const token = (await activateDevice(db, code, clock.now(), true))!;
    expect(await access.isKioskTablet(db, token)).toBe(true);
    expect(await signInStaff(db, token, "1234", clock.now())).toEqual({ ok: false, reason: "device" });

    expect(await access.isKioskTablet(db, await activatedDevice())).toBe(false); // a Staff tablet's Kiosk stays the online one
    expect(await access.isKioskTablet(db, "not-a-device")).toBe(false);
    const [kiosk] = (await access.listDevices(db)).filter((d) => d.kiosk);
    await access.deactivateDevice(db, kiosk.id, clock.now());
    expect(await access.isKioskTablet(db, token)).toBe(false);
  });

  it("rejects an expired code", async () => {
    const code = await createActivationCode(db, "Bar tablet", clock.now());
    clock.advance(minutes(16));
    expect(await activateDevice(db, code, clock.now())).toBeNull();
  });
});

describe("Staff PIN sign-in", () => {
  let deviceToken: string;
  beforeEach(async () => {
    await addStaff("Ana", "1234");
    deviceToken = await activatedDevice();
  });

  it("rejects a PIN on a device that isn't an activated Shop device", async () => {
    expect(await signInStaff(db, "not-a-device", "1234", clock.now())).toEqual({ ok: false, reason: "device" });

    await db.update(shopDevice).set({ active: false });
    expect(await signInStaff(db, deviceToken, "1234", clock.now())).toEqual({ ok: false, reason: "device" });
  });

  it("starts a Shift and keeps the Staff member signed in for it", async () => {
    const session = await staffSession(deviceToken, "1234");
    const me = await currentStaff(db, session, deviceToken, clock.now());
    expect(me).toMatchObject({ name: "Ana", staffId: expect.any(Number), shiftId: expect.any(Number) });

    clock.advance(minutes(8 * 60));
    expect(await currentStaff(db, session, deviceToken, clock.now())).toMatchObject({ name: "Ana" });
  });

  it("rejects a wrong PIN", async () => {
    expect(await signInStaff(db, deviceToken, "9999", clock.now())).toEqual({ ok: false, reason: "pin" });
  });

  it("locks the device for 5 minutes after 5 wrong PINs", async () => {
    for (let i = 0; i < 4; i++) {
      expect(await signInStaff(db, deviceToken, "0000", clock.now())).toEqual({ ok: false, reason: "pin" });
    }
    expect(await signInStaff(db, deviceToken, "0000", clock.now())).toEqual({ ok: false, reason: "locked" });
    expect(await signInStaff(db, deviceToken, "1234", clock.now())).toEqual({ ok: false, reason: "locked" });

    clock.advance(minutes(5));
    expect(await signInStaff(db, deviceToken, "1234", clock.now())).toMatchObject({ ok: true });
  });

  it("a correct PIN resets the wrong-PIN count", async () => {
    for (let i = 0; i < 4; i++) await signInStaff(db, deviceToken, "0000", clock.now());
    await staffSession(deviceToken, "1234");
    expect(await signInStaff(db, deviceToken, "0000", clock.now())).toEqual({ ok: false, reason: "pin" });
  });

  it("Switch staff: a colleague's PIN takes over; the first Shift stays open and resumes", async () => {
    await addStaff("Ben", "5678");
    const ana = await staffSession(deviceToken, "1234");
    const ben = await staffSession(deviceToken, "5678");
    expect(await currentStaff(db, ben, deviceToken, clock.now())).toMatchObject({ name: "Ben" });

    const anaAgain = await staffSession(deviceToken, "1234");
    const first = await currentStaff(db, ana, deviceToken, clock.now());
    const resumed = await currentStaff(db, anaAgain, deviceToken, clock.now());
    expect(resumed!.shiftId).toBe(first!.shiftId);
    expect(await db.$count(shift)).toBe(2);
  });

  it("ends the session when the Shift ends, the Staff member is deactivated, or on another device", async () => {
    const session = await staffSession(deviceToken, "1234");
    const otherDevice = await activatedDevice("Bar tablet");
    expect(await currentStaff(db, session, otherDevice, clock.now())).toBeNull();

    await db.update(staff).set({ active: false });
    expect(await currentStaff(db, session, deviceToken, clock.now())).toBeNull();
    expect(await signInStaff(db, deviceToken, "1234", clock.now())).toEqual({ ok: false, reason: "pin" });

    await db.update(staff).set({ active: true });
    await db.update(shift).set({ endedAt: clock.now() }).where(eq(shift.id, (await currentStaff(db, session, deviceToken, clock.now()))!.shiftId));
    expect(await currentStaff(db, session, deviceToken, clock.now())).toBeNull();
  });
});

describe("Owner manages Staff", () => {
  let deviceToken: string;
  beforeEach(async () => {
    deviceToken = await activatedDevice();
  });

  it("adds Staff with a name and 4-digit PIN that works on a Shop device", async () => {
    await access.addStaff(db, { name: " Carla ", pin: "4321" });
    expect(await access.listStaff(db)).toEqual([{ id: expect.any(Number), name: "Carla", active: true }]);
    expect(await signInStaff(db, deviceToken, "4321", clock.now())).toMatchObject({ ok: true });
  });

  it("rejects malformed PINs and PINs another active Staff member uses", async () => {
    await access.addStaff(db, { name: "Carla", pin: "4321" });
    await expect(access.addStaff(db, { name: "Dan", pin: "123" })).rejects.toMatchObject({ code: "pinFormat" });
    await expect(access.addStaff(db, { name: "Dan", pin: "12a4" })).rejects.toMatchObject({ code: "pinFormat" });
    await expect(access.addStaff(db, { name: "Dan", pin: "4321" })).rejects.toMatchObject({ code: "pinTaken" });
    await expect(access.addStaff(db, { name: " ", pin: "1111" })).rejects.toMatchObject({ code: "nameRequired" });
  });

  it("resets a PIN: the old one stops working, the new one works", async () => {
    const id = await access.addStaff(db, { name: "Carla", pin: "4321" });
    await access.resetStaffPin(db, id, "8765");
    expect(await signInStaff(db, deviceToken, "4321", clock.now())).toEqual({ ok: false, reason: "pin" });
    expect(await signInStaff(db, deviceToken, "8765", clock.now())).toMatchObject({ ok: true });
    await access.resetStaffPin(db, id, "8765"); // keeping your own PIN isn't a clash
  });

  it("deactivating Staff ends their Shift, signs them out and frees their PIN", async () => {
    const id = await access.addStaff(db, { name: "Carla", pin: "4321" });
    const session = await staffSession(deviceToken, "4321");
    await access.deactivateStaff(db, id, clock.now());

    expect(await currentStaff(db, session, deviceToken, clock.now())).toBeNull();
    expect(await signInStaff(db, deviceToken, "4321", clock.now())).toEqual({ ok: false, reason: "pin" });
    expect((await db.select().from(shift))[0].endedAt).toEqual(clock.now());
    await access.addStaff(db, { name: "Dan", pin: "4321" });
  });

  it("reactivates Staff with a new PIN, which mustn't clash with an active one", async () => {
    const id = await access.addStaff(db, { name: "Carla", pin: "4321" });
    await access.deactivateStaff(db, id, clock.now());
    await access.addStaff(db, { name: "Dan", pin: "4321" });
    await expect(access.reactivateStaff(db, id, "4321")).rejects.toMatchObject({ code: "pinTaken" });
    await access.reactivateStaff(db, id, "5555");
    expect((await access.listStaff(db)).find((s) => s.id === id)?.active).toBe(true);
    expect(await signInStaff(db, deviceToken, "5555", clock.now())).toMatchObject({ ok: true });
  });
});

describe("Owner manages Shop devices", () => {
  it("lists devices and deactivates a lost one, ending Shifts on it", async () => {
    await addStaff("Ana", "1234");
    const deviceToken = await activatedDevice("Counter tablet");
    const session = await staffSession(deviceToken, "1234");
    const [device] = await access.listDevices(db);
    expect(device).toMatchObject({ label: "Counter tablet", active: true, activatedAt: clock.now() });

    await access.deactivateDevice(db, device.id, clock.now());
    expect(await signInStaff(db, deviceToken, "1234", clock.now())).toEqual({ ok: false, reason: "device" });
    expect(await currentStaff(db, session, deviceToken, clock.now())).toBeNull();
    expect((await db.select().from(shift))[0].endedAt).toEqual(clock.now());
    expect((await access.listDevices(db))[0].active).toBe(false);
  });
});
