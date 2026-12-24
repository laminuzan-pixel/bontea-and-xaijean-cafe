import { beforeEach, expect, it } from "vitest";
import { fakeClock, minutes, testDb } from "../../test/harness";
import type { Db } from "@/db";
import { seed } from "@/db/seed";
import { shift, shopDevice, staff } from "@/db/schema";
import * as menu from "./menu";
import * as ordering from "./ordering";
import { defaultLine } from "./pricing";
import { endShift } from "./shifts";

let db: Db;
let clock: ReturnType<typeof fakeClock>;

beforeEach(async () => {
  db = await testDb();
  await seed(db, { email: "owner@example.test", password: "dev-only" });
  clock = fakeClock("2026-11-14T02:00:00Z"); // 10:00 Manila
});

async function startShift(name: string) {
  const [s] = await db.insert(staff).values({ name, pinHash: "unused" }).returning({ id: staff.id });
  const [d] = await db.insert(shopDevice).values({ label: `${name}'s till`, tokenHash: name, activatedAt: clock.now() }).returning({ id: shopDevice.id });
  const [sh] = await db.insert(shift).values({ staffId: s.id, deviceId: d.id, startedAt: clock.now() }).returning({ id: shift.id });
  return { staffId: s.id, shiftId: sh.id };
}

async function oneDrink(name: string, quantity = 1) {
  const d = (await menu.readMenu(db)).categories.flatMap((c) => c.drinks).find((x) => x.name === name)!;
  return { ...defaultLine(d)!, quantity };
}

it("expected cash = Cash-paid Orders in the Shift − cash handed back in it; the summary shows the difference", async () => {
  const ana = await startShift("Ana");
  const jun = await startShift("Jun");
  const ring = (who: typeof ana, paymentMethod: "cash" | "qr_transfer", lines: Awaited<ReturnType<typeof oneDrink>>[]) =>
    ordering.ringUpCounterOrder(db, who, { lines, paymentMethod, dineIn: false }, clock.now());

  await ring(ana, "cash", [await oneDrink("Matcha Latte", 2)]); // ₱260
  await ring(ana, "qr_transfer", [await oneDrink("Matcha Latte")]); // not cash
  const kiosk = async () =>
    ordering.placeKioskOrder(
      db,
      { customerName: "Bea", fulfillment: "pickup", paymentMethod: "cash", lines: [await oneDrink("Wintermelon Milk Tea")] },
      clock.now(),
    );
  await ordering.markPaidAtCounter(db, ana, (await kiosk()).id, clock.now()); // ₱110 paid at Ana's till
  await ordering.markPaidAtCounter(db, ana, (await kiosk()).id, clock.now(), "qr_transfer"); // scanned the counter's QR code: not cash
  const handedBack = await ring(ana, "cash", [await oneDrink("Passion Fruit Green Tea")]); // ₱100…
  await ordering.staffCancelOrder(db, ana, handedBack.id, "Wrong drink", clock.now()); // …given back
  const laterRefund = await ring(ana, "cash", [await oneDrink("Iced Spanish Latte")]); // ₱130, Ana keeps it
  await ring(jun, "cash", [await oneDrink("Matcha Latte")]); // Jun's till, not Ana's
  await ordering.staffCancelOrder(db, jun, laterRefund.id, "Spilled", clock.now()); // Jun hands back ₱130

  clock.advance(minutes(240));
  const summary = await endShift(db, ana.shiftId, 49000, clock.now());
  expect(summary).toMatchObject({
    staffName: "Ana",
    orders: 6, // every Order paid at Ana's till, cash or QR
    cashSales: 26000 + 11000 + 10000 + 13000,
    cashRefunds: 10000,
    expectedCash: 50000,
    countedCash: 49000,
    difference: -1000, // ₱10 short
  });
  expect(summary.endedAt).toEqual(clock.now());

  expect(await endShift(db, jun.shiftId, 0, clock.now())).toMatchObject({ cashSales: 13000, cashRefunds: 13000, expectedCash: 0 });
});

it("a Shift ends once, and counted cash must be pesos and centavos", async () => {
  const ana = await startShift("Ana");
  await expect(endShift(db, ana.shiftId, -1, clock.now())).rejects.toMatchObject({ code: "badCount" });
  await endShift(db, ana.shiftId, 0, clock.now());
  await expect(endShift(db, ana.shiftId, 0, clock.now())).rejects.toMatchObject({ code: "shiftEnded" });
});
