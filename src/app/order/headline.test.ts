import { expect, it } from "vitest";
import { strings } from "@/lib/strings";
import type { CustomerOrder } from "./customerView";
import { orderHeadline, placedWhen } from "./headline";

const s = strings.kiosk.status;
const base: Omit<CustomerOrder, "lines"> = {
  token: "t",
  orderNumber: 7,
  customerName: "Bea",
  status: "new",
  paymentStatus: "unpaid",
  paymentMethod: "cash",
  fulfillment: "pickup",
  deliveryZoneName: null,
  riderName: null,
  subtotal: 12000,
  deliveryFee: 0,
  discount: 0,
  total: 12000,
  placedAt: new Date("2026-11-16T02:00:00Z").getTime(), // 10:00 Manila
  cancelReason: null,
  refundStatus: null,
  proof: null,
};

it("tells a cash Customer to pay at the counter by the auto-cancel time", () => {
  expect(orderHeadline(base)).toMatchObject({ title: s.payAtCounter, body: s.payAtCounterBody("#007"), step: 0, deadline: "10:30 AM", canCancel: true });
});

it("shows the Payment proof review, its rejection and what the Customer can do", () => {
  const qr = { ...base, paymentMethod: "qr_transfer" as const };
  expect(orderHeadline({ ...qr, proof: { review: "submitted", rejectReason: null } })).toMatchObject({
    title: s.checking,
    deadline: null,
    canCancel: false,
    canReupload: false,
  });
  expect(orderHeadline({ ...qr, proof: { review: "rejected", rejectReason: "Blurry" } })).toMatchObject({
    title: s.rejected,
    body: s.rejectedBody("Blurry"),
    canReupload: true,
    canCancel: true,
  });
});

it("follows Delivery to Out for delivery, and stops once done", () => {
  const paid = { ...base, paymentStatus: "paid" as const, fulfillment: "delivery" as const };
  expect(orderHeadline({ ...paid, status: "out_for_delivery", riderName: "Jun" })).toMatchObject({ title: s.onTheWay, step: 3, finished: false });
  expect(orderHeadline({ ...paid, status: "completed" })).toMatchObject({ title: s.doneDelivery, step: 4, finished: true, canCancel: false });
  expect(orderHeadline({ ...base, status: "cancelled", cancelReason: "Unpaid after 30 minutes" })).toMatchObject({
    title: s.cancelled,
    body: "Reason: Unpaid after 30 minutes.",
    finished: true,
  });
});

it("says when an Order was placed in Manila days", () => {
  const at = new Date("2026-11-16T07:15:00Z").getTime(); // 3:15 PM Manila
  expect(placedWhen(at, new Date("2026-11-16T15:00:00Z").getTime())).toBe("Today, 3:15 PM"); // 11 PM Manila
  expect(placedWhen(at, new Date("2026-11-16T17:00:00Z").getTime())).toBe("Yesterday, 3:15 PM"); // 1 AM the next Manila day
  expect(placedWhen(at, new Date("2026-11-20T02:00:00Z").getTime())).toBe("Nov 16, 3:15 PM");
});
