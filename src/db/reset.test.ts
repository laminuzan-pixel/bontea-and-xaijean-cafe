import { expect, it } from "vitest";
import { testDb } from "../../test/harness";
import { resetData } from "./reset";
import { seed } from "./seed";
import * as s from "./schema";

it("wipes orders, staff and devices but keeps the Owner, menu and settings", async () => {
  const db = await testDb();
  await seed(db, { email: "owner@example.com", password: "pw" });
  const [branch] = await db.select().from(s.branch);
  const [drink] = await db.select().from(s.drink);
  await db.update(s.drink).set({ photoKey: "menu/photo.jpg" });

  const [staff] = await db.insert(s.staff).values({ name: "Ana", pinHash: "x" }).returning();
  const [device] = await db.insert(s.shopDevice).values({ label: "Tablet", tokenHash: "t", activatedAt: new Date() }).returning();
  const [shift] = await db.insert(s.shift).values({ staffId: staff.id, deviceId: device.id, startedAt: new Date() }).returning();
  await db.update(s.shopState).set({ kioskPaused: true, pausedByStaffId: staff.id, pausedAt: new Date() });
  const [order] = await db
    .insert(s.order)
    .values({
      branchId: branch.id, orderNumber: 1, orderDate: "2026-12-01", publicToken: "p", channel: "counter",
      fulfillment: "pickup", status: "completed", paymentStatus: "paid", paymentMethod: "cash", customerName: "C",
      placedAt: new Date(), placedByStaffId: staff.id, paidShiftId: shift.id,
    })
    .returning();
  const [line] = await db.insert(s.orderLine).values({ orderId: order.id, drinkId: drink.id, drinkName: "D", sizeName: "M", quantity: 1 }).returning();
  await db.insert(s.orderLineOption).values({ orderLineId: line.id, groupName: "Sugar", optionName: "50%" });
  await db.insert(s.orderEvent).values({ orderId: order.id, to: "new", actor: "staff", staffId: staff.id, at: new Date() });
  await db.insert(s.paymentProof).values({ orderId: order.id, uploadedAt: new Date(), reviewedByStaffId: staff.id });
  await db.insert(s.dailyCounter).values({ branchId: branch.id, date: "2026-12-01", lastNumber: 1 });

  await resetData(db);

  for (const t of [s.order, s.orderLine, s.orderLineOption, s.orderEvent, s.paymentProof, s.dailyCounter, s.shift, s.staff, s.shopDevice])
    expect(await db.$count(t)).toBe(0);
  expect(await db.$count(s.owner)).toBe(1);
  expect(await db.$count(s.drink)).toBe(5);
  expect(await db.$count(s.drinkSizePrice)).toBe(10);
  expect(await db.$count(s.deliveryZone)).toBe(3);
  expect((await db.select().from(s.drink))[0].photoKey).toBe("menu/photo.jpg");
  expect(await db.select().from(s.shopState)).toEqual([expect.objectContaining({ kioskPaused: false, pausedByStaffId: null })]);
});
