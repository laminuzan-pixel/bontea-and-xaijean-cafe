import { beforeEach, describe, expect, it } from "vitest";
import { fakeClock, fakeStorage, minutes, testDb } from "../../../test/harness";
import type { Db } from "@/db";
import { seed } from "@/db/seed";
import { orderEvent, shift, shopDevice, staff } from "@/db/schema";
import * as menu from "../menu";
import * as shop from "../shop";
import type { CartLine } from "../pricing";
import * as ordering from ".";

let db: Db;
let clock: ReturnType<typeof fakeClock>;
let storage: ReturnType<typeof fakeStorage>;
let ana: { staffId: number; shiftId: number };

// Seed: Opening hours 10:00–21:00 Manila daily; the clock starts at 10:00 Manila (02:00Z).
beforeEach(async () => {
  db = await testDb();
  await seed(db, { email: "owner@example.test", password: "dev-only" });
  clock = fakeClock("2026-11-14T02:00:00Z");
  storage = fakeStorage();
  const [row] = await db.insert(staff).values({ name: "Ana", pinHash: "unused" }).returning({ id: staff.id });
  const [device] = await db.insert(shopDevice).values({ label: "Counter", tokenHash: "unused", activatedAt: clock.now() }).returning({ id: shopDevice.id });
  const [sh] = await db.insert(shift).values({ staffId: row.id, deviceId: device.id, startedAt: clock.now() }).returning({ id: shift.id });
  ana = { staffId: row.id, shiftId: sh.id };
});

/** A cart line by names, with Sugar 50% and Regular ice picked where the Drink has those groups. */
async function line(drinkName: string, opts: { size?: string; addOns?: string[]; quantity?: number } = {}): Promise<CartLine> {
  const drinks = (await menu.readMenu(db)).categories.flatMap((c) => c.drinks);
  const d = drinks.find((x) => x.name === drinkName)!;
  const pick = (group: string, name: string) => d.groups.find((g) => g.name === group)?.options.find((o) => o.name === name)?.id;
  const optionIds = [pick("Sugar level", "50%"), pick("Ice level", "Regular ice"), ...(opts.addOns ?? []).map((a) => pick("Add-ons", a))];
  return {
    drinkId: d.id,
    sizeOptionId: d.prices.find((p) => p.size === (opts.size ?? "Regular"))!.sizeOptionId,
    optionIds: optionIds.filter((x): x is number => x !== undefined),
    quantity: opts.quantity ?? 1,
  };
}

async function proof() {
  const { key } = await ordering.paymentProofUpload(storage, "image/png", 200_000);
  return key;
}

async function zoneId(name: string) {
  return (await shop.getShop(db)).deliveryZones.find((z) => z.name === name)!.id;
}

const cashPickup = async (lines?: CartLine[]) =>
  ordering.placeKioskOrder(
    db,
    { customerName: "Bea", fulfillment: "pickup", paymentMethod: "cash", lines: lines ?? [await line("Brown Sugar Pearl Milk Tea")] },
    clock.now(),
  );

const qrPickup = async () =>
  ordering.placeKioskOrder(
    db,
    { customerName: "Bea", fulfillment: "pickup", paymentMethod: "qr_transfer", lines: [await line("Wintermelon Milk Tea")], proofKey: await proof() },
    clock.now(),
  );

const view = async (token: string) => (await ordering.orderByToken(db, token))!;

describe("Kiosk placement", () => {
  it("prices on the server, snapshots lines and gives Order numbers from 1", async () => {
    const placed = await cashPickup([
      await line("Brown Sugar Pearl Milk Tea", { size: "Large", addOns: ["Pearls", "Cheese foam"], quantity: 2 }),
      await line("Iced Spanish Latte"),
    ]);
    expect(placed.orderNumber).toBe(1);
    expect(placed.publicToken.length).toBeGreaterThanOrEqual(20);

    const o = await view(placed.publicToken);
    expect(o).toMatchObject({ status: "new", paymentStatus: "unpaid", channel: "kiosk", orderNumber: 1 });
    // (145 + 15 + 25) × 2 + 130
    expect(o).toMatchObject({ subtotal: 50000, discount: 0, deliveryFee: 0, total: 50000 });
    expect(o.lines[0]).toMatchObject({ drinkName: "Brown Sugar Pearl Milk Tea", sizeName: "Large", unitPrice: 18500, quantity: 2, lineTotal: 37000 });
    expect(o.lines[0].options.map((x) => x.optionName)).toEqual(["50%", "Regular ice", "Pearls", "Cheese foam"]);
    expect(o.lines[1].options.map((x) => x.optionName)).toEqual(["Regular ice"]);

    expect((await cashPickup()).orderNumber).toBe(2);
  });

  it("gives the Kiosk tablet's Orders their own Channel and Dine-in; an Order from a phone can't claim either", async () => {
    const input = { customerName: "Bea", fulfillment: "pickup" as const, paymentMethod: "cash" as const, lines: [await line("Matcha Latte")], dineIn: true };
    const tablet = await ordering.placeKioskOrder(db, input, clock.now(), true);
    expect(tablet.total).toBe(13000);
    expect(await view(tablet.publicToken)).toMatchObject({ channel: "kiosk_tablet", dineIn: true, status: "new", paymentStatus: "unpaid" });
    const phone = await ordering.placeKioskOrder(db, input, clock.now());
    expect(await view(phone.publicToken)).toMatchObject({ channel: "kiosk", dineIn: false });
  });

  it("rejects a closed or paused Kiosk", async () => {
    clock.set("2026-11-14T13:00:00Z"); // 21:00 Manila: closed
    await expect(cashPickup()).rejects.toMatchObject({ code: "kioskClosed" });
    clock.set("2026-11-14T03:00:00Z");
    expect(await shop.isKioskPaused(db)).toBe(false);
    await shop.setKioskPaused(db, true, ana.staffId, clock.now());
    expect(await shop.isKioskPaused(db)).toBe(true);
    await expect(cashPickup()).rejects.toMatchObject({ code: "kioskClosed" });
  });

  it("rejects Sold out Drinks and Add-ons, and Options the Drink doesn't have", async () => {
    const pearls = await line("Matcha Latte", { addOns: ["Pearls"] });
    const drinks = (await menu.readMenu(db)).categories.flatMap((c) => c.drinks);
    const matcha = drinks.find((d) => d.name === "Matcha Latte")!;
    await menu.setOptionSoldOut(db, pearls.optionIds[2], true);
    await expect(cashPickup([pearls])).rejects.toMatchObject({ code: "soldOut" });
    await menu.setDrinkSoldOut(db, matcha.id, true);
    await expect(cashPickup([await line("Matcha Latte")])).rejects.toMatchObject({ code: "soldOut" });

    const latte = await line("Iced Spanish Latte");
    await expect(cashPickup([{ ...latte, optionIds: [...latte.optionIds, pearls.optionIds[0]] }])).rejects.toMatchObject({ code: "badLine" });
    await expect(cashPickup([{ ...latte, optionIds: [] }])).rejects.toMatchObject({ code: "badLine" }); // Ice level is required
    await expect(cashPickup([])).rejects.toMatchObject({ code: "emptyCart" });
  });

  it("QR transfer needs a Payment proof that was uploaded through us", async () => {
    const base = { customerName: "Bea", fulfillment: "pickup" as const, paymentMethod: "qr_transfer" as const, lines: [await line("Matcha Latte")] };
    await expect(ordering.paymentProofUpload(storage, "image/png", 6 * 1024 * 1024)).rejects.toMatchObject({ code: "photoSize" });
    await expect(ordering.placeKioskOrder(db, { ...base, customerName: "B".repeat(201) }, clock.now())).rejects.toMatchObject({ code: "tooLong" });
    await expect(ordering.placeKioskOrder(db, base, clock.now())).rejects.toMatchObject({ code: "proofRequired" });
    await expect(ordering.placeKioskOrder(db, { ...base, proofKey: "drinks/1/x.png" }, clock.now())).rejects.toMatchObject({ code: "photoNotOwned" });
    const o = await view((await qrPickup()).publicToken);
    expect(o.proof).toMatchObject({ review: "submitted", rejectReason: null });
  });

  it("forces Delivery to QR transfer, adds the fee and blocks Orders below the zone minimum", async () => {
    const delivery = async (zone: string, lines: CartLine[], paymentMethod: "cash" | "qr_transfer" = "qr_transfer") =>
      ordering.placeKioskOrder(
        db,
        {
          customerName: "Bea",
          fulfillment: "delivery",
          paymentMethod,
          lines,
          proofKey: await proof(),
          delivery: { zoneId: await zoneId(zone), address: "12 Rizal St", landmark: "Blue gate", phone: "09171234567" },
        },
        clock.now(),
      );
    const one = [await line("Matcha Latte")]; // ₱130
    await expect(delivery("Poblacion", one, "cash")).rejects.toMatchObject({ code: "deliveryNeedsQr" });
    await expect(delivery("Kayan East", one)).rejects.toMatchObject({ code: "belowMinimum" }); // minimum ₱300
    await expect(
      ordering.placeKioskOrder(
        db,
        { customerName: "Bea", fulfillment: "delivery", paymentMethod: "qr_transfer", lines: one, proofKey: await proof(), delivery: { zoneId: await zoneId("Poblacion"), address: "12 Rizal St", landmark: "", phone: "123" } },
        clock.now(),
      ),
    ).rejects.toMatchObject({ code: "badPhone" });

    const placed = await delivery("Kayan East", [await line("Matcha Latte", { quantity: 3 })]); // ₱390
    expect(await view(placed.publicToken)).toMatchObject({ subtotal: 39000, deliveryFee: 6000, total: 45000, deliveryZoneName: "Kayan East" });

    await shop.setDeliveryZoneActive(db, await zoneId("Poblacion"), false);
    await expect(delivery("Poblacion", one)).rejects.toMatchObject({ code: "badZone" });
  });

  it("never lets two placements share an Order number, and restarts at Manila midnight", async () => {
    const placed = await Promise.all(Array.from({ length: 5 }, () => cashPickup()));
    expect(new Set(placed.map((p) => p.orderNumber))).toEqual(new Set([1, 2, 3, 4, 5]));

    await shop.setOpeningHours(db, Array(7).fill({ opens: "00:00", closes: "23:59" }));
    clock.set("2026-11-14T15:58:00Z"); // 23:58 Saturday Manila
    expect((await cashPickup()).orderNumber).toBe(6);
    clock.set("2026-11-14T16:00:00Z"); // 00:00 Sunday Manila
    expect((await cashPickup()).orderNumber).toBe(1);
  });

  it("keeps past Orders' prices when the menu changes", async () => {
    const placed = await cashPickup();
    const l = await line("Brown Sugar Pearl Milk Tea");
    await menu.setDrinkPrices(db, l.drinkId, [{ sizeOptionId: l.sizeOptionId, price: 99900 }]);
    await menu.updateDrink(db, l.drinkId, { categoryId: 1, name: "Renamed", description: "" });
    const o = await view(placed.publicToken);
    expect(o).toMatchObject({ total: 12000 });
    expect(o.lines[0]).toMatchObject({ drinkName: "Brown Sugar Pearl Milk Tea", unitPrice: 12000 });
  });
});

describe("Payment", () => {
  it("cash Kiosk Order: pay at the counter, then Brewing", async () => {
    const placed = await cashPickup();
    await expect(ordering.advanceOrder(db, ana, placed.id, clock.now())).rejects.toMatchObject({ code: "badTransition" }); // never Brewing before Paid
    await ordering.markPaidAtCounter(db, ana, placed.id, clock.now());
    expect(await view(placed.publicToken)).toMatchObject({ status: "brewing", paymentStatus: "paid" });
    await expect(ordering.markPaidAtCounter(db, ana, placed.id, clock.now())).rejects.toMatchObject({ code: "badTransition" });
  });

  it("QR transfer: approving the Payment proof makes it Paid and Brewing", async () => {
    const placed = await qrPickup();
    await expect(ordering.markPaidAtCounter(db, ana, placed.id, clock.now())).rejects.toMatchObject({ code: "badTransition" });
    await ordering.approvePaymentProof(db, ana, placed.id, clock.now());
    const o = await view(placed.publicToken);
    expect(o).toMatchObject({ status: "brewing", paymentStatus: "paid", proof: { review: "approved" } });
  });

  it("a rejected Payment proof shows the reason; uploading again returns it to Submitted", async () => {
    const placed = await qrPickup();
    await expect(ordering.rejectPaymentProof(db, ana, placed.id, " ", clock.now())).rejects.toMatchObject({ code: "reasonRequired" });
    await ordering.rejectPaymentProof(db, ana, placed.id, "Amount doesn't match", clock.now());
    expect(await view(placed.publicToken)).toMatchObject({
      status: "new",
      paymentStatus: "unpaid",
      proof: { review: "rejected", rejectReason: "Amount doesn't match" },
    });
    await expect(ordering.approvePaymentProof(db, ana, placed.id, clock.now())).rejects.toMatchObject({ code: "badTransition" });

    expect(storage.objects.size).toBe(1);
    await ordering.submitPaymentProof(db, storage, placed.publicToken, await proof(), clock.now());
    expect((await view(placed.publicToken)).proof).toMatchObject({ review: "submitted", rejectReason: null });
    expect(storage.objects.size).toBe(1); // the rejected image is gone
    await expect(ordering.submitPaymentProof(db, storage, placed.publicToken, await proof(), clock.now())).rejects.toMatchObject({ code: "badTransition" });
    await ordering.approvePaymentProof(db, ana, placed.id, clock.now());
    expect(await view(placed.publicToken)).toMatchObject({ status: "brewing", paymentStatus: "paid" });
  });
});

describe("Order status", () => {
  it("Pickup: Brewing → Ready → Completed", async () => {
    const placed = await cashPickup();
    await ordering.markPaidAtCounter(db, ana, placed.id, clock.now());
    await ordering.advanceOrder(db, ana, placed.id, clock.now());
    expect((await view(placed.publicToken)).status).toBe("ready");
    await ordering.advanceOrder(db, ana, placed.id, clock.now());
    expect((await view(placed.publicToken)).status).toBe("completed");
    await expect(ordering.advanceOrder(db, ana, placed.id, clock.now())).rejects.toMatchObject({ code: "badTransition" });
  });

  it("Delivery: Ready → Out for delivery with the Rider's name → Completed", async () => {
    const placed = await ordering.placeKioskOrder(
      db,
      {
        customerName: "Bea",
        fulfillment: "delivery",
        paymentMethod: "qr_transfer",
        lines: [await line("Matcha Latte")],
        proofKey: await proof(),
        delivery: { zoneId: await zoneId("Poblacion"), address: "12 Rizal St", landmark: "", phone: "09171234567" },
      },
      clock.now(),
    );
    await ordering.approvePaymentProof(db, ana, placed.id, clock.now());
    await ordering.advanceOrder(db, ana, placed.id, clock.now());
    await expect(ordering.advanceOrder(db, ana, placed.id, clock.now())).rejects.toMatchObject({ code: "riderRequired" });
    await ordering.advanceOrder(db, ana, placed.id, clock.now(), "Jun");
    expect(await view(placed.publicToken)).toMatchObject({ status: "out_for_delivery", riderName: "Jun" });
    await ordering.advanceOrder(db, ana, placed.id, clock.now());
    expect((await view(placed.publicToken)).status).toBe("completed");
  });

  it("records an Order event with the actor for every transition", async () => {
    const placed = await qrPickup();
    await ordering.rejectPaymentProof(db, ana, placed.id, "Blurry", clock.now());
    await ordering.submitPaymentProof(db, storage, placed.publicToken, await proof(), clock.now());
    await ordering.approvePaymentProof(db, ana, placed.id, clock.now());
    const events = await db.select().from(orderEvent).orderBy(orderEvent.id);
    expect(events.map((e) => [e.from, e.to, e.actor, e.staffId])).toEqual([
      [null, "new", "customer", null],
      ["proof_submitted", "proof_rejected", "staff", ana.staffId],
      ["proof_rejected", "proof_submitted", "customer", null],
      ["new", "brewing", "staff", ana.staffId],
    ]);
  });
});

describe("Cancelling", () => {
  it("a Customer can cancel only while Unpaid", async () => {
    const a = await cashPickup();
    await ordering.customerCancelOrder(db, a.publicToken, clock.now());
    expect((await view(a.publicToken)).status).toBe("cancelled");

    const b = await cashPickup();
    await ordering.markPaidAtCounter(db, ana, b.id, clock.now());
    await expect(ordering.customerCancelOrder(db, b.publicToken, clock.now())).rejects.toMatchObject({ code: "badTransition" });
  });

  it("a Customer can't cancel while their Payment proof is being checked (they may already have paid)", async () => {
    const placed = await qrPickup();
    await expect(ordering.customerCancelOrder(db, placed.publicToken, clock.now())).rejects.toMatchObject({ code: "proofInReview" });
    await ordering.rejectPaymentProof(db, ana, placed.id, "Blurry", clock.now());
    await ordering.customerCancelOrder(db, placed.publicToken, clock.now());
    expect((await view(placed.publicToken)).status).toBe("cancelled");
  });

  it("Staff cancelling a Paid QR-transfer Order makes a Refund due, then sent", async () => {
    const placed = await qrPickup();
    await ordering.approvePaymentProof(db, ana, placed.id, clock.now());
    await expect(ordering.staffCancelOrder(db, ana, placed.id, "", clock.now())).rejects.toMatchObject({ code: "reasonRequired" });
    await ordering.staffCancelOrder(db, ana, placed.id, "Out of milk", clock.now());
    expect(await view(placed.publicToken)).toMatchObject({ status: "cancelled", cancelReason: "Out of milk", refundStatus: "due" });

    await ordering.markRefundSent(db, ana, placed.id, clock.now());
    expect((await view(placed.publicToken)).refundStatus).toBe("sent");
    await expect(ordering.markRefundSent(db, ana, placed.id, clock.now())).rejects.toMatchObject({ code: "badTransition" });
  });

  it("an Unpaid Order cancelled by Staff owes no Refund", async () => {
    const placed = await qrPickup();
    await ordering.staffCancelOrder(db, ana, placed.id, "Customer left", clock.now());
    expect((await view(placed.publicToken)).refundStatus).toBeNull();
    await expect(ordering.staffCancelOrder(db, ana, placed.id, "Again", clock.now())).rejects.toMatchObject({ code: "badTransition" });
  });

  it("Kiosk Orders still Unpaid 30 minutes after placing cancel themselves, unless a Payment proof awaits review", async () => {
    const cash = await cashPickup();
    const tablet = await ordering.placeKioskOrder(db, { customerName: "Bea", fulfillment: "pickup", paymentMethod: "cash", lines: [await line("Matcha Latte")] }, clock.now(), true);
    const qr = await qrPickup();
    await ordering.rejectPaymentProof(db, ana, qr.id, "Blurry", clock.now());
    const reviewing = await qrPickup();
    const paid = await cashPickup();
    await ordering.markPaidAtCounter(db, ana, paid.id, clock.now());
    const counter = await ordering.ringUpCounterOrder(db, ana, { lines: [await line("Matcha Latte")], paymentMethod: "cash", dineIn: false }, clock.now());

    clock.advance(minutes(29));
    expect(await ordering.autoCancelExpired(db, clock.now())).toBe(0);
    clock.advance(minutes(1));
    expect(await ordering.autoCancelExpired(db, clock.now())).toBe(3);
    expect((await view(tablet.publicToken)).status).toBe("cancelled");
    expect(await view(cash.publicToken)).toMatchObject({ status: "cancelled", cancelReason: "Unpaid after 30 minutes" });
    expect((await view(qr.publicToken)).status).toBe("cancelled");
    expect((await view(reviewing.publicToken)).status).toBe("new");
    expect((await view(paid.publicToken)).status).toBe("brewing");
    expect((await view(counter.publicToken)).status).toBe("brewing");
    const last = (await db.select().from(orderEvent).orderBy(orderEvent.id)).at(-1)!;
    expect(last).toMatchObject({ to: "cancelled", actor: "system" });
  });
});

describe("Counter Orders", () => {
  it("are created Paid and Brewing, by the acting Staff member", async () => {
    const placed = await ordering.ringUpCounterOrder(
      db,
      ana,
      { lines: [await line("Wintermelon Milk Tea", { quantity: 2 })], paymentMethod: "qr_transfer", dineIn: true },
      clock.now(),
    );
    expect(await view(placed.publicToken)).toMatchObject({
      channel: "counter",
      status: "brewing",
      paymentStatus: "paid",
      paymentMethod: "qr_transfer",
      dineIn: true,
      total: 22000,
      orderNumber: 1,
    });
  });

  it("apply the Senior/PWD discount only to the holder's Drinks, with their name and ID, VAT-aware", async () => {
    const lola = { name: "Lola Nena", idNumber: "SC-123" };
    // ₱120 for the holder, ₱110 for a friend
    const lines = async () => [{ ...(await line("Brown Sugar Pearl Milk Tea")), seniorPwd: true }, await line("Wintermelon Milk Tea")];
    const ring = async (seniorPwd: typeof lola | undefined, ls?: CartLine[]) =>
      ordering.ringUpCounterOrder(db, ana, { lines: ls ?? (await lines()), paymentMethod: "cash", dineIn: false, seniorPwd }, clock.now());

    await expect(ring({ ...lola, idNumber: " " })).rejects.toMatchObject({ code: "seniorPwdDetails" });
    await expect(ring(undefined)).rejects.toMatchObject({ code: "seniorPwdDetails" }); // holder's Drink ticked, no holder
    await expect(ring(lola, [await line("Matcha Latte")])).rejects.toMatchObject({ code: "seniorPwdLines" }); // holder, nothing ticked

    const nonVat = await ordering.orderById(db, (await ring(lola)).id);
    expect(nonVat).toMatchObject({ subtotal: 23000, discount: 2400, total: 20600, seniorPwdName: "Lola Nena", seniorPwdId: "SC-123" });
    expect(nonVat!.lines.map((l) => [l.drinkName, l.seniorPwd])).toEqual([
      ["Brown Sugar Pearl Milk Tea", true],
      ["Wintermelon Milk Tea", false],
    ]);

    await shop.setVatRegistered(db, true);
    expect(await ordering.orderById(db, (await ring(lola)).id)).toMatchObject({ subtotal: 23000, discount: 3429, total: 19571 });
  });

  it("ignore Senior/PWD ticks sent from the Kiosk (only Staff can apply the discount)", async () => {
    const placed = await cashPickup([{ ...(await line("Brown Sugar Pearl Milk Tea")), seniorPwd: true }]);
    const o = await ordering.orderById(db, placed.id);
    expect(o).toMatchObject({ discount: 0, total: 12000 });
    expect(o!.lines[0].seniorPwd).toBe(false);
  });
});

describe("Queries", () => {
  it("the Order board lists open Orders oldest first; the done list has today's Completed and Cancelled", async () => {
    const a = await cashPickup();
    clock.advance(minutes(1));
    const b = await qrPickup();
    clock.advance(minutes(1));
    const c = await cashPickup();
    await ordering.customerCancelOrder(db, c.publicToken, clock.now());

    const board = await ordering.openOrders(db);
    expect(board.map((o) => o.id)).toEqual([a.id, b.id]);
    expect(board[1]).toMatchObject({ customerName: "Bea", paymentMethod: "qr_transfer", proof: { review: "submitted" } });
    expect(board[1].lines[0].drinkName).toBe("Wintermelon Milk Tea");

    expect((await ordering.todaysDoneOrders(db, clock.now())).map((o) => o.id)).toEqual([c.id]);
    clock.advance(24 * minutes(60));
    expect(await ordering.todaysDoneOrders(db, clock.now())).toEqual([]);
  });

  it("every change the Order board shows moves the last event id (the board poll skips reading Orders otherwise)", async () => {
    let last = await ordering.lastEventId(db);
    expect(last).toBe(0);
    const moved = async (change: () => Promise<unknown>) => {
      await change();
      const next = await ordering.lastEventId(db);
      expect(next).toBeGreaterThan(last);
      last = next;
    };
    const qr = await qrPickup();
    await moved(async () => ordering.rejectPaymentProof(db, ana, qr.id, "Blurry", clock.now()));
    await moved(async () => ordering.submitPaymentProof(db, storage, qr.publicToken, await proof(), clock.now()));
    await moved(() => ordering.approvePaymentProof(db, ana, qr.id, clock.now()));
    await moved(() => ordering.advanceOrder(db, ana, qr.id, clock.now()));
    await moved(() => ordering.staffCancelOrder(db, ana, qr.id, "Out of milk", clock.now()));
    await moved(() => ordering.markRefundSent(db, ana, qr.id, clock.now()));
    const cash = await cashPickup();
    await moved(() => ordering.markPaidAtCounter(db, ana, cash.id, clock.now()));
    let unpaid = await cashPickup();
    await moved(() => ordering.customerCancelOrder(db, unpaid.publicToken, clock.now()));
    await moved(async () => ordering.ringUpCounterOrder(db, ana, { lines: [await line("Matcha Latte")], paymentMethod: "cash", dineIn: false }, clock.now()));
    await moved(async () => (unpaid = await cashPickup()));
    clock.advance(minutes(30));
    await moved(() => ordering.autoCancelExpired(db, clock.now()));
  });

  it("reads several Orders by public token at once, each with its own lines, leaving unknown tokens out", async () => {
    const a = await cashPickup();
    const b = await qrPickup();
    const found = await ordering.ordersByTokens(db, [b.publicToken, "nope", a.publicToken]);
    expect(Object.fromEntries(found.map((o) => [o.id, o.lines.map((l) => l.drinkName)]))).toEqual({
      [a.id]: ["Brown Sugar Pearl Milk Tea"],
      [b.id]: ["Wintermelon Milk Tea"],
    });
    expect(found.find((o) => o.id === b.id)!.proof).toMatchObject({ review: "submitted" });
    expect(await ordering.ordersByTokens(db, [])).toEqual([]);
  });

  it("an unknown public token finds nothing, and the Customer's view never carries the proof's object key", async () => {
    expect(await ordering.orderByToken(db, "nope")).toBeNull();
    const o = await view((await qrPickup()).publicToken);
    expect(JSON.stringify(o)).not.toContain("proofs/");
  });

  it("Staff can open an Order by id and get its Payment proof's key for a signed URL", async () => {
    const qr = await qrPickup();
    const cash = await cashPickup();
    expect((await ordering.orderById(db, qr.id))?.orderNumber).toBe(qr.orderNumber);
    expect(await ordering.orderById(db, 9999)).toBeNull();
    expect(await ordering.proofObjectKey(db, qr.id)).toMatch(/^proofs\//);
    expect(await ordering.proofObjectKey(db, cash.id)).toBeNull();
  });
});
