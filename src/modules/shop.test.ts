import { beforeEach, describe, expect, it } from "vitest";
import { fakeStorage, testDb } from "../../test/harness";
import type { Db } from "@/db";
import { seed } from "@/db/seed";
import * as shop from "./shop";

let db: Db;

beforeEach(async () => {
  db = await testDb();
  await seed(db, { email: "owner@example.com", password: "pw" });
});

// 2026-11-14 is a Saturday (weekday 6). Manila is UTC+8.
const manila = (localIso: string) => new Date(`${localIso}+08:00`);
const tenToNine = { opens: "10:00", closes: "21:00" };

describe("isAcceptingKioskOrders", () => {
  beforeEach(async () => {
    // Closed Sundays and Mondays; Tuesday–Saturday 10:00–21:00.
    await shop.setOpeningHours(db, [null, null, tenToNine, tenToNine, tenToNine, tenToNine, tenToNine]);
  });

  it("accepts inside Opening hours (Manila time) and not after closing", async () => {
    expect(await shop.isAcceptingKioskOrders(db, manila("2026-11-14T10:00"))).toBe(true);
    expect(await shop.isAcceptingKioskOrders(db, manila("2026-11-14T20:59"))).toBe(true);
    expect(await shop.isAcceptingKioskOrders(db, manila("2026-11-14T21:00"))).toBe(false);
    expect(await shop.isAcceptingKioskOrders(db, manila("2026-11-14T09:59"))).toBe(false);
  });

  it("says when it next opens: later today, or the next open day", async () => {
    expect(await shop.kioskStatus(db, manila("2026-11-14T08:00"))).toEqual({
      accepting: false,
      reason: "closed",
      nextOpening: { weekday: 6, opens: "10:00", daysAhead: 0 },
    });
    // Saturday night → skips closed Sunday and Monday → Tuesday.
    expect(await shop.kioskStatus(db, manila("2026-11-14T22:00"))).toMatchObject({
      nextOpening: { weekday: 2, opens: "10:00", daysAhead: 3 },
    });
  });

  it("counts the time until opening while closed, and none while open or paused", async () => {
    const until = async (iso: string) => shop.msUntilOpening(await shop.kioskStatus(db, manila(iso)), manila(iso));
    expect(await until("2026-11-14T08:00")).toBe(2 * 60 * 60_000);
    expect(await until("2026-11-14T09:59:30")).toBe(30_000);
    expect(await until("2026-11-14T22:00")).toBe((3 * 24 - 12) * 60 * 60_000); // Tuesday 10:00
    expect(await until("2026-11-14T12:00")).toBeNull();
    await shop.setKioskPaused(db, true, null, manila("2026-11-14T12:00"));
    expect(await until("2026-11-14T12:00")).toBeNull();
    await shop.setOpeningHours(db, [null, null, null, null, null, null, null]);
    expect(await until("2026-11-14T12:00")).toBe(Infinity);
  });

  it("stops accepting while Staff have the Kiosk paused", async () => {
    const open = manila("2026-11-14T12:00");
    await shop.setKioskPaused(db, true, null, open);
    expect(await shop.kioskStatus(db, open)).toEqual({ accepting: false, reason: "paused" });
    await shop.setKioskPaused(db, false, null, open);
    expect(await shop.isAcceptingKioskOrders(db, open)).toBe(true);
  });

  it("keeps overnight hours open past midnight, counted on the day they opened", async () => {
    // Saturday only, 16:00 to 02:00 Sunday.
    await shop.setOpeningHours(db, [null, null, null, null, null, null, { opens: "16:00", closes: "02:00" }]);
    expect(await shop.isAcceptingKioskOrders(db, manila("2026-11-14T15:59"))).toBe(false);
    expect(await shop.isAcceptingKioskOrders(db, manila("2026-11-14T23:30"))).toBe(true);
    expect(await shop.isAcceptingKioskOrders(db, manila("2026-11-15T01:59"))).toBe(true);
    expect(await shop.isAcceptingKioskOrders(db, manila("2026-11-15T02:00"))).toBe(false);
    expect(await shop.isAcceptingKioskOrders(db, manila("2026-11-15T16:00"))).toBe(false); // Sunday is closed
  });

  it("rejects hours that open and close at the same time, or aren't times", async () => {
    await expect(shop.setOpeningHours(db, [{ opens: "10:00", closes: "10:00" }])).rejects.toMatchObject({ code: "badHours" });
    await expect(shop.setOpeningHours(db, [{ opens: "10am", closes: "21:00" }])).rejects.toMatchObject({ code: "badHours" });
    expect((await shop.getShop(db)).hours[2]).toEqual(tenToNine);
  });
});

describe("shop settings", () => {
  it("defaults to non-VAT and saves details and the VAT setting", async () => {
    expect((await shop.getShop(db)).vatRegistered).toBe(false);
    await shop.updateShopDetails(db, { name: " Leaf & Pearl ", address: "12 Rizal St, Poblacion" });
    await shop.setVatRegistered(db, true);
    expect(await shop.getShop(db)).toMatchObject({ name: "Leaf & Pearl", address: "12 Rizal St, Poblacion", vatRegistered: true });
  });

  it("manages Delivery Areas with a fee and optional minimum, never deleting them", async () => {
    const id = await shop.createDeliveryZone(db, { name: "Bagong Silang", fee: 5000, minimum: null });
    await shop.updateDeliveryZone(db, id, { name: "Bagong Silang", fee: 5500, minimum: 25000 });
    await shop.setDeliveryZoneActive(db, id, false);
    const zone = (await shop.getShop(db)).deliveryZones.find((z) => z.id === id);
    expect(zone).toEqual({ id, name: "Bagong Silang", fee: 5500, minimum: 25000, active: false });

    await expect(shop.createDeliveryZone(db, { name: "X", fee: -1, minimum: null })).rejects.toMatchObject({ code: "badPrice" });
  });

  it("keeps up to 3 payment QR codes and deletes the image when one is removed", async () => {
    const storage = fakeStorage();
    const ids = [];
    for (const label of ["GCash", "Maya", "BPI"]) {
      const { key } = await shop.paymentQrUpload(storage, "image/png");
      ids.push(await shop.addPaymentQr(db, { label, imageKey: key }));
    }
    const { key: fourth } = await shop.paymentQrUpload(storage, "image/png");
    await expect(shop.addPaymentQr(db, { label: "GoTyme", imageKey: fourth })).rejects.toMatchObject({ code: "tooManyQrs" });
    await expect(shop.addPaymentQr(db, { label: "Fake", imageKey: "drinks/1/x.png" })).rejects.toMatchObject({ code: "photoNotOwned" });

    await shop.removePaymentQr(db, storage, ids[1]);
    expect((await shop.getShop(db)).paymentQrs.map((q) => q.label)).toEqual(["GCash", "BPI"]);
    expect(storage.objects.size).toBe(3); // GCash, BPI and the rejected fourth upload
  });
});
