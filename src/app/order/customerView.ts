import "server-only";
import type { OrderDetails } from "@/modules/ordering";

/** Only what the Customer's order page shows: no staff ids, Senior/PWD ID, phone or address (anyone with the share link sees it). */
export const customerView = (o: OrderDetails) => ({
  token: o.publicToken,
  orderNumber: o.orderNumber,
  customerName: o.customerName,
  status: o.status,
  paymentStatus: o.paymentStatus,
  paymentMethod: o.paymentMethod,
  fulfillment: o.fulfillment,
  deliveryZoneName: o.deliveryZoneName,
  riderName: o.riderName,
  subtotal: o.subtotal,
  deliveryFee: o.deliveryFee,
  discount: o.discount,
  total: o.total,
  placedAt: o.placedAt.getTime(),
  cancelReason: o.cancelReason,
  refundStatus: o.refundStatus,
  proof: o.proof && { review: o.proof.review, rejectReason: o.proof.rejectReason },
  lines: o.lines.map((l) => ({
    id: l.id,
    drinkName: l.drinkName,
    sizeName: l.sizeName,
    quantity: l.quantity,
    lineTotal: l.lineTotal,
    options: l.options.map((x) => x.optionName),
  })),
});

export type CustomerOrder = ReturnType<typeof customerView>;
