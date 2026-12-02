import { expect, it } from "vitest";
import { boardStep } from "./staffCard";

const o = { status: "new", paymentStatus: "unpaid", paymentMethod: "cash", fulfillment: "pickup", proof: null } as const;

it("offers the one next action per card", () => {
  expect(boardStep(o)).toEqual({ kind: "markPaid" });
  expect(boardStep({ ...o, paymentMethod: "qr_transfer", proof: { review: "submitted", rejectReason: null } })).toEqual({ kind: "review" });
  expect(boardStep({ ...o, paymentMethod: "qr_transfer", proof: { review: "rejected", rejectReason: "Blurry" } })).toEqual({ kind: "waitingProof" });
  expect(boardStep({ ...o, status: "brewing", paymentStatus: "paid" })).toEqual({ kind: "advance", to: "ready" });
  expect(boardStep({ ...o, status: "ready", paymentStatus: "paid" })).toEqual({ kind: "advance", to: "completed" });
  expect(boardStep({ ...o, status: "ready", paymentStatus: "paid", fulfillment: "delivery" })).toEqual({ kind: "advance", to: "out_for_delivery" });
  expect(boardStep({ ...o, status: "out_for_delivery", paymentStatus: "paid", fulfillment: "delivery" })).toEqual({ kind: "advance", to: "completed" });
  expect(boardStep({ ...o, status: "completed", paymentStatus: "paid" })).toBeNull();
});
