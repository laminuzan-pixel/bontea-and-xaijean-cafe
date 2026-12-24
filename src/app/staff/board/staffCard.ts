import type { OrderDetails } from "@/modules/ordering";

/** What an Order board card needs (Staff only: includes Delivery contact details for the Rider). `shiftId`: whoever is looking. */
export const staffCard = (o: OrderDetails, shiftId: number) => ({
  id: o.id,
  mine: o.channel === "counter" && o.paidShiftId === shiftId, // rung up in this Shift, so on this tablet
  orderNumber: o.orderNumber,
  channel: o.channel,
  fulfillment: o.fulfillment,
  status: o.status,
  paymentStatus: o.paymentStatus,
  paymentMethod: o.paymentMethod,
  customerName: o.customerName,
  dineIn: o.dineIn,
  deliveryZoneName: o.deliveryZoneName,
  address: o.address,
  landmark: o.landmark,
  phone: o.phone,
  riderName: o.riderName,
  total: o.total,
  placedAt: o.placedAt.getTime(),
  cancelReason: o.cancelReason,
  refundStatus: o.refundStatus,
  proof: o.proof && { review: o.proof.review, rejectReason: o.proof.rejectReason },
  lines: o.lines.map((l) => ({ id: l.id, quantity: l.quantity, drinkName: l.drinkName, sizeName: l.sizeName, options: l.options.map((x) => x.optionName) })),
});

export type StaffCard = ReturnType<typeof staffCard>;

export type BoardStep =
  | { kind: "review" } // Payment proof to Approve / Reject
  | { kind: "markPaid" } // Kiosk cash, pay at the counter
  | { kind: "waitingProof" } // rejected, Customer to upload again
  | { kind: "advance"; to: "ready" | "out_for_delivery" | "completed" };

/** The one main action a card offers (stories 57–61). Brewing only ever starts through payment. */
export function boardStep(o: Pick<StaffCard, "status" | "paymentStatus" | "paymentMethod" | "fulfillment" | "proof">): BoardStep | null {
  if (o.status === "new") {
    if (o.paymentStatus === "paid") return null;
    if (o.paymentMethod === "cash") return { kind: "markPaid" };
    return o.proof?.review === "submitted" ? { kind: "review" } : { kind: "waitingProof" };
  }
  if (o.status === "brewing") return { kind: "advance", to: "ready" };
  if (o.status === "ready") return { kind: "advance", to: o.fulfillment === "delivery" ? "out_for_delivery" : "completed" };
  if (o.status === "out_for_delivery") return { kind: "advance", to: "completed" };
  return null;
}
