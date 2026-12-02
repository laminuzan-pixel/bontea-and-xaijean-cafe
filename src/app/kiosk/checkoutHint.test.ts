import { expect, it } from "vitest";
import { strings } from "@/lib/strings";
import { checkoutHint, stepProblems, type CheckoutState } from "./checkoutHint";

const h = strings.kiosk.hint;
const ready: CheckoutState = {
  lineCount: 1,
  anyUnavailable: false,
  name: "Bea",
  delivery: true,
  zone: { minimum: 30000 },
  address: "12 Rizal St",
  phone: "0917 123 4567",
  subtotal: 39000,
  total: 45000,
  qr: true,
  proofTotal: 45000,
};

it("names the first thing missing before Place order works", () => {
  expect(checkoutHint(ready)).toEqual({ canPlace: true, hint: h.qrOk });
  expect(checkoutHint({ ...ready, delivery: false, qr: false, proofTotal: null })).toEqual({ canPlace: true, hint: h.cashOk });
  expect(checkoutHint({ ...ready, lineCount: 0, name: "" }).hint).toBe(h.empty);
  expect(checkoutHint({ ...ready, anyUnavailable: true }).hint).toBe(h.unavailable);
  expect(checkoutHint({ ...ready, name: " " }).hint).toBe(h.name);
  expect(checkoutHint({ ...ready, zone: null }).hint).toBe(h.zone);
  expect(checkoutHint({ ...ready, phone: "" }).hint).toBe(h.details);
  expect(checkoutHint({ ...ready, phone: "123" }).hint).toBe(h.phone);
  expect(checkoutHint({ ...ready, phone: "+63 917-123-4567" }).canPlace).toBe(true);
  expect(checkoutHint({ ...ready, subtotal: 29900 })).toEqual({ canPlace: false, hint: h.belowMinimum("₱300") });
  expect(checkoutHint({ ...ready, proofTotal: null }).hint).toBe(h.proof);
  expect(checkoutHint({ ...ready, proofTotal: 40000 }).hint).toBe(h.proofStale); // cart changed after paying
  expect(checkoutHint({ ...ready, uploading: true }).canPlace).toBe(false); // a replacement is still uploading
});

it("shows each problem on the step that fixes it", () => {
  expect(stepProblems(ready)).toEqual([null, null, null, null]);
  // An empty name and no Delivery Area: Continue is off on step 2 for the Area, on step 3 for the name.
  expect(stepProblems({ ...ready, zone: null, name: "" })).toEqual([null, h.zone, h.name, null]);
  expect(stepProblems({ ...ready, subtotal: 29900 })[1]).toBe(h.belowMinimum("₱300"));
  expect(stepProblems({ ...ready, anyUnavailable: true })[0]).toBe(h.unavailable);
  // Pickup with cash needs only a name: no address, no Payment proof.
  expect(stepProblems({ ...ready, delivery: false, zone: null, address: "", phone: "", qr: false, proofTotal: null })).toEqual([null, null, null, null]);
});
