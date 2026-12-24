import { beforeEach, describe, expect, it } from "vitest";
import { fakeClock, testDb } from "../../test/harness";
import type { Db } from "@/db";
import { seed } from "@/db/seed";
import { shift, shopDevice, staff } from "@/db/schema";
import * as menu from "./menu";
import * as ordering from "./ordering";
import { defaultLine, type CartLine } from "./pricing";
import * as reports from "./reports";
import * as shop from "./shop";
import { endShift } from "./shifts";

let db: Db;
let clock: ReturnType<typeof fakeClock>;
const tills: Record<string, { staffId: number; shiftId: number }> = {};

beforeEach(async () => {
  db = await testDb();
  await seed(db, { email: "owner@example.test", password: "dev-only" });
  clock = fakeClock("2026-11-14T02:00:00Z"); // Saturday 10:00 Manila
  for (const name of ["Ana", "Jun"]) {
    const [s] = await db.insert(staff).values({ name, pinHash: "unused" }).returning({ id: staff.id });
    const [d] = await db.insert(shopDevice).values({ label: `${name}'s till`, tokenHash: name, activatedAt: clock.now() }).returning({ id: shopDevice.id });
    const [sh] = await db.insert(shift).values({ staffId: s.id, deviceId: d.id, startedAt: clock.now() }).returning({ id: shift.id });
    tills[name] = { staffId: s.id, shiftId: sh.id };
  }
});

async function line(name: string, quantity = 1): Promise<CartLine> {
  const d = (await menu.readMenu(db)).categories.flatMap((c) => c.drinks).find((x) => x.name === name)!;
  return { ...defaultLine(d)!, quantity };
}
const at = (iso: string) => clock.set(iso);
const ring = async (who: string, paymentMethod: "cash" | "qr_transfer", lines: CartLine[], seniorPwd?: { name: string; idNumber: string }) =>
  ordering.ringUpCounterOrder(db, tills[who], { lines, paymentMethod, dineIn: false, seniorPwd }, clock.now());
const kiosk = async (paymentMethod: "cash" | "qr_transfer", lines: CartLine[]) =>
  ordering.placeKioskOrder(
    db,
    { customerName: "Bea", fulfillment: "pickup", paymentMethod, lines, proofKey: paymentMethod === "qr_transfer" ? "proofs/x.png" : undefined },
    clock.now(),
  );

describe("one shop day", () => {
  beforeEach(async () => {
    at("2026-11-13T05:00:00Z"); // Friday 1 PM: outside "today"
    await ring("Ana", "cash", [await line("Matcha Latte")]);

    at("2026-11-14T02:15:00Z"); // 10 AM
    await ring("Ana", "cash", [await line("Matcha Latte", 2)]); // ₱260 cash, 2 cups
    at("2026-11-14T05:05:00Z"); // 1 PM
    await ring("Jun", "qr_transfer", [{ ...(await line("Brown Sugar Pearl Milk Tea", 3)), seniorPwd: true }], { name: "Lola Nena", idNumber: "SC-123" }); // ₱360 − ₱72 = ₱288
    const k = await kiosk("cash", [await line("Wintermelon Milk Tea")]); // ₱110
    await ordering.markPaidAtCounter(db, tills.Jun, k.id, clock.now());
    const refunded = await kiosk("qr_transfer", [await line("Iced Spanish Latte")]); // ₱130 paid, then Refund
    await ordering.approvePaymentProof(db, tills.Ana, refunded.id, clock.now());
    await ordering.staffCancelOrder(db, tills.Ana, refunded.id, "Out of milk", clock.now());
    await kiosk("cash", [await line("Matcha Latte")]); // never paid: not a sale
    const handedBack = await ring("Ana", "cash", [await line("Passion Fruit Green Tea")]); // ₱100 cash, handed back
    await ordering.staffCancelOrder(db, tills.Ana, handedBack.id, "Wrong drink", clock.now());
  });

  const today = () => reports.reportRange("today", clock.now())!;

  it("counts only Paid, not Cancelled Orders: KPIs", async () => {
    expect(await reports.kpis(db, today())).toEqual({
      grossSales: 26000 + 36000 + 11000, // before the Senior/PWD discount
      discounts: 7200,
      netSales: 26000 + 28800 + 11000,
      orders: 3,
      cups: 6,
      averageOrder: Math.round((26000 + 28800 + 11000) / 3),
    });
  });

  it("counts the Delivery fee in gross as well as net sales", async () => {
    const zone = (await shop.getShop(db)).deliveryZones.find((z) => z.name === "Poblacion")!.id;
    const placed = await ordering.placeKioskOrder(
      db,
      {
        customerName: "Bea",
        fulfillment: "delivery",
        paymentMethod: "qr_transfer",
        lines: [await line("Wintermelon Milk Tea")], // ₱110 + ₱40 fee
        proofKey: "proofs/x.png",
        delivery: { zoneId: zone, address: "12 Rizal St", landmark: "", phone: "09171234567" },
      },
      clock.now(),
    );
    await ordering.approvePaymentProof(db, tills.Ana, placed.id, clock.now());
    const k = await reports.kpis(db, today());
    expect(k.grossSales).toBe(26000 + 36000 + 11000 + 15000);
    expect(k.grossSales - k.discounts).toBe(k.netSales);
  });

  it("splits Cash and QR transfer, Channels and hours (Manila)", async () => {
    expect(await reports.salesByPayment(db, today())).toEqual([
      { method: "cash", orders: 2, sales: 37000 },
      { method: "qr_transfer", orders: 1, sales: 28800 },
    ]);
    expect(await reports.salesByChannel(db, today())).toEqual([
      { channel: "counter", orders: 2, sales: 54800 },
      { channel: "kiosk", orders: 1, sales: 11000 },
    ]);
    expect(await reports.salesByHour(db, today())).toEqual([
      { hour: 10, orders: 1, sales: 26000 },
      { hour: 13, orders: 2, sales: 39800 },
    ]);
  });

  it("ranks Drinks by cups, with revenue", async () => {
    const top = await reports.topDrinks(db, today());
    expect(top.map((d) => [d.name, d.cups, d.revenue])).toEqual([
      ["Brown Sugar Pearl Milk Tea", 3, 36000],
      ["Matcha Latte", 2, 26000],
      ["Wintermelon Milk Tea", 1, 11000],
    ]);
  });

  it("lists Refunds separately, and Senior/PWD discounts with the holder's ID", async () => {
    expect(await reports.refunds(db, today())).toMatchObject([{ total: 13000, refundStatus: "due", cancelReason: "Out of milk" }]);
    expect(await reports.seniorPwd(db, today())).toMatchObject([{ holderName: "Lola Nena", holderId: "SC-123", holdersDrinks: 36000, discount: 7200 }]);
  });

  it("credits sales to the Staff member who took the payment, and lists End-of-shift summaries", async () => {
    expect(await reports.salesByStaff(db, today())).toEqual([
      { staffName: "Jun", orders: 2, sales: 39800 },
      { staffName: "Ana", orders: 1, sales: 26000 },
    ]);
    clock.set("2026-11-14T10:00:00Z");
    await endShift(db, tills.Ana.shiftId, 25000, clock.now());
    const [ana] = await reports.shiftSummaries(db, reports.reportRange("7", clock.now())!);
    expect(ana).toMatchObject({ staffName: "Ana", deviceLabel: "Ana's till", expectedCash: 13000 + 26000 + 10000 - 10000, countedCash: 25000 }); // Friday's sale was on this Shift too
    expect(ana.difference).toBe(25000 - ana.expectedCash);
  });

  it("lists what needs the Owner: Refunds still due and Sold out Drinks, and counts Orders per status", async () => {
    const matcha = (await menu.readMenu(db)).categories.flatMap((c) => c.drinks).find((x) => x.name === "Matcha Latte")!;
    await menu.setDrinkSoldOut(db, matcha.id, true);
    clock.set("2026-11-20T02:00:00Z"); // a week later: due Refunds still show
    const needs = await reports.needsYou(db);
    expect(needs.refundsDue).toMatchObject([{ total: 13000, cancelReason: "Out of milk" }]);
    expect(needs.soldOut).toEqual(["Matcha Latte"]);
    const range = reports.reportRange("custom", clock.now(), "2026-11-14", "2026-11-14")!;
    expect(await reports.orderStatusCounts(db, { range })).toEqual({ brewing: 3, new: 1, cancelled: 2 });
    expect(await reports.orderStatusCounts(db, { range, channel: "kiosk" })).toEqual({ brewing: 1, new: 1, cancelled: 1 });
  });

  it("widens to 7 days and to a custom range", async () => {
    expect((await reports.kpis(db, reports.reportRange("7", clock.now())!)).orders).toBe(4);
    expect((await reports.kpis(db, reports.reportRange("custom", clock.now(), "2026-11-13", "2026-11-13")!)).orders).toBe(1);
  });
});

it("reads ranges as Manila dates, and refuses bad custom ranges", () => {
  const now = new Date("2026-11-14T17:00:00Z"); // already Sunday 1 AM in Manila
  expect(reports.reportRange("today", now)).toEqual({ from: "2026-11-15", to: "2026-11-15" });
  expect(reports.reportRange("7", now)).toEqual({ from: "2026-11-09", to: "2026-11-15" });
  expect(reports.reportRange("30", now)).toEqual({ from: "2026-10-17", to: "2026-11-15" });
  expect(reports.reportRange("custom", now, "2026-11-01", "2026-11-03")).toEqual({ from: "2026-11-01", to: "2026-11-03" });
  expect(reports.reportRange("custom", now, "2026-11-03", "2026-11-01")).toBeNull();
  expect(reports.reportRange("custom", now, "nope", "2026-11-01")).toBeNull();
  expect(reports.reportRange("custom", now, "2025-01-01", "2026-11-01")).toBeNull(); // over a year
  expect(reports.rangeDays(reports.reportRange("30", now)!)).toBe(30);
  expect(reports.rangeDays({ from: "2026-11-15", to: "2026-11-15" })).toBe(1);
});

it("finds Orders by date, Channel, Order status and Payment status, newest first", async () => {
  const a = await ring("Ana", "cash", [await line("Matcha Latte")]);
  clock.advance(60_000);
  const b = await kiosk("cash", [await line("Matcha Latte")]);
  const range = reports.reportRange("today", clock.now())!;
  expect((await reports.orderList(db, { range })).map((o) => o.id)).toEqual([b.id, a.id]);
  expect((await reports.orderList(db, { range, channel: "kiosk" })).map((o) => o.id)).toEqual([b.id]);
  expect((await reports.orderList(db, { range, status: "brewing" })).map((o) => o.id)).toEqual([a.id]);
  expect((await reports.orderList(db, { range, paymentStatus: "unpaid" })).map((o) => o.id)).toEqual([b.id]);
});
