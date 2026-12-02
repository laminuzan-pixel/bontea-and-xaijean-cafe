import { beforeEach, expect, it } from "vitest";
import { fakeClock, fakeStorage, testDb } from "../../test/harness";
import type { Db } from "@/db";
import { seed } from "@/db/seed";
import { order, paymentProof, shift, shopDevice, staff } from "@/db/schema";
import { eq } from "drizzle-orm";
import { retentionPurge } from "./jobs";
import * as menu from "./menu";
import * as ordering from "./ordering";
import { defaultLine } from "./pricing";
import * as shop from "./shop";

const days = (n: number) => n * 24 * 60 * 60_000;

let db: Db;
let clock: ReturnType<typeof fakeClock>;
let storage: ReturnType<typeof fakeStorage>;
let ana: { staffId: number; shiftId: number };

beforeEach(async () => {
  db = await testDb();
  await seed(db, { email: "owner@example.test", password: "dev-only" });
  clock = fakeClock("2026-11-14T02:00:00Z"); // 10:00 Manila
  storage = fakeStorage();
  const [s] = await db.insert(staff).values({ name: "Ana", pinHash: "unused" }).returning({ id: staff.id });
  const [d] = await db.insert(shopDevice).values({ label: "Counter", tokenHash: "x", activatedAt: clock.now() }).returning({ id: shopDevice.id });
  const [sh] = await db.insert(shift).values({ staffId: s.id, deviceId: d.id, startedAt: clock.now() }).returning({ id: shift.id });
  ana = { staffId: s.id, shiftId: sh.id };
});

/** A Delivery Order paid by QR transfer with a Payment proof, then Completed. */
async function deliveredOrder() {
  const drinks = (await menu.readMenu(db)).categories.flatMap((c) => c.drinks);
  const line = { ...defaultLine(drinks.find((d) => d.name === "Matcha Latte")!)!, quantity: 3 };
  const zone = (await shop.getShop(db)).deliveryZones[0];
  const { key } = await ordering.paymentProofUpload(storage, "image/png", 1000);
  const placed = await ordering.placeKioskOrder(
    db,
    {
      customerName: "Bea",
      fulfillment: "delivery",
      paymentMethod: "qr_transfer",
      lines: [line],
      proofKey: key,
      delivery: { zoneId: zone.id, address: "12 Rizal St", landmark: "Blue gate", phone: "09171234567" },
    },
    clock.now(),
  );
  await ordering.approvePaymentProof(db, ana, placed.id, clock.now());
  await ordering.advanceOrder(db, ana, placed.id, clock.now());
  await ordering.advanceOrder(db, ana, placed.id, clock.now(), "Jun");
  await ordering.advanceOrder(db, ana, placed.id, clock.now());
  return { ...placed, key };
}

const row = async (id: number) => {
  const [o] = await db.select().from(order).where(eq(order.id, id));
  const [p] = await db.select().from(paymentProof).where(eq(paymentProof.orderId, id));
  return { o, p };
};

it("30 days after an Order is done, removes phone, address and the Payment proof, and keeps the Order and totals", async () => {
  const done = await deliveredOrder();
  const before = await row(done.id);
  expect(storage.objects.has(`private/${done.key}`)).toBe(true);

  clock.advance(days(30) - 60_000);
  expect((await retentionPurge(db, storage, clock.now())).purged).toBe(0);

  clock.advance(60_000);
  expect((await retentionPurge(db, storage, clock.now())).purged).toBe(1);
  const after = await row(done.id);
  expect(after.o).toMatchObject({ phone: null, address: null, landmark: null });
  expect(after.o).toMatchObject({ total: before.o.total, subtotal: before.o.subtotal, deliveryFee: before.o.deliveryFee, customerName: "Bea", status: "completed" });
  expect(after.p).toMatchObject({ objectKey: null, review: "approved", purgedAt: clock.now() });
  expect(storage.objects.has(`private/${done.key}`)).toBe(false);
  expect((await ordering.orderById(db, done.id))?.lines).toHaveLength(1);

  expect((await retentionPurge(db, storage, clock.now())).purged).toBe(0); // nothing left to remove
});

it("counts from when the Order was done, and leaves open Orders alone", async () => {
  const drinks = (await menu.readMenu(db)).categories.flatMap((c) => c.drinks);
  const zone = (await shop.getShop(db)).deliveryZones[0];
  const { key } = await ordering.paymentProofUpload(storage, "image/png", 1000);
  const open = await ordering.placeKioskOrder(
    db,
    {
      customerName: "Carlo",
      fulfillment: "delivery",
      paymentMethod: "qr_transfer",
      lines: [{ ...defaultLine(drinks[0])!, quantity: 3 }],
      proofKey: key,
      delivery: { zoneId: zone.id, address: "1 Mabini St", landmark: "", phone: "09181234567" },
    },
    clock.now(),
  );
  const late = await deliveredOrder(); // placed now…
  clock.advance(days(10));
  await ordering.staffCancelOrder(db, ana, open.id, "Customer didn't come", clock.now()); // …cancelled 10 days later

  clock.advance(days(25)); // 35 days after placing, 25 after the cancel
  expect((await retentionPurge(db, storage, clock.now())).purged).toBe(1); // only `late`, done on day 0
  expect((await row(open.id)).o.phone).toBe("09181234567");
  clock.advance(days(5));
  expect((await retentionPurge(db, storage, clock.now())).purged).toBe(1);
  expect((await row(open.id)).o.phone).toBeNull();
  expect((await row(late.id)).o.phone).toBeNull();
});

it("works through a backlog bigger than one batch in a single run", async () => {
  const [a, b, c] = [await deliveredOrder(), await deliveredOrder(), await deliveredOrder()];
  clock.advance(days(31));
  expect((await retentionPurge(db, storage, clock.now(), 2)).purged).toBe(3);
  for (const o of [a, b, c]) expect((await row(o.id)).o.phone).toBeNull();
});

it("keeps the Order's personal data when its image can't be deleted, so the next run tries again", async () => {
  const done = await deliveredOrder();
  clock.advance(days(31));
  const flaky = { ...storage, delete: async () => Promise.reject(new Error("storage down")) };
  expect(await retentionPurge(db, flaky, clock.now(), 1)).toEqual({ purged: 0, failed: 1 }); // and the run still ends
  expect((await row(done.id)).p.objectKey).toBe(done.key);
  expect((await retentionPurge(db, storage, clock.now())).purged).toBe(1);
  expect((await row(done.id)).p.objectKey).toBeNull();
});
