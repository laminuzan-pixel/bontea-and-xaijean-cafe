import { strings } from "@/lib/strings";
import { clock12, manilaClock, manilaDate } from "@/lib/time";
import type { CustomerOrder } from "./customerView";

const s = strings.kiosk.status;
const UNPAID_LIMIT_MS = 30 * 60_000;

/** What the Customer's order page says right now (stories 27–33), and how far along the progress bar is. */
export function orderHeadline(o: Omit<CustomerOrder, "lines">) {
  const no = strings.orderNumber(o.orderNumber);
  const delivery = o.fulfillment === "delivery";
  const steps = delivery ? strings.kiosk.stepsDelivery : strings.kiosk.stepsPickup;
  const step = { new: 0, brewing: 1, ready: 2, out_for_delivery: 3, completed: steps.length - 1, cancelled: -1 }[o.status];
  const unpaid = o.status === "new" && o.paymentStatus === "unpaid";
  const review = o.proof?.review;
  // Auto-cancel skips Orders whose Payment proof is waiting for Staff, so don't warn those Customers.
  const deadline = unpaid && review !== "submitted" ? clock12(manilaClock(new Date(o.placedAt + UNPAID_LIMIT_MS)).time) : null;

  const [title, body] =
    o.status === "cancelled"
      ? [s.cancelled, o.cancelReason ? s.cancelledBody(o.cancelReason) : ""]
      : unpaid && o.paymentMethod === "cash"
        ? [s.payAtCounter, s.payAtCounterBody(no)]
        : unpaid && review === "rejected"
          ? [s.rejected, s.rejectedBody(o.proof?.rejectReason ?? "")]
          : unpaid
            ? [s.checking, s.checkingBody]
            : o.status === "brewing"
              ? [s.brewing, s.brewingBody]
              : o.status === "ready"
                ? delivery
                  ? [s.readyDelivery, s.readyDeliveryBody]
                  : [s.ready, s.readyBody(no)]
                : o.status === "out_for_delivery"
                  ? [s.onTheWay, s.onTheWayBody(o.riderName)]
                  : [delivery ? s.doneDelivery : s.done, s.doneBody];

  return {
    title,
    body,
    steps,
    step,
    deadline,
    canReupload: unpaid && review === "rejected",
    canCancel: unpaid && review !== "submitted",
    finished: o.status === "completed" || o.status === "cancelled",
  };
}

const DAY_MS = 24 * 60 * 60_000;
const monthDay = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", month: "short", day: "numeric" });

/** When an Order was placed, Manila time: "Today, 3:15 PM", "Yesterday, 5:40 PM" or "Nov 18, 2:05 PM". */
export function placedWhen(placedAt: number, now = Date.now()) {
  const at = new Date(placedAt);
  const time = clock12(manilaClock(at).time);
  const day = manilaDate(at);
  if (day === manilaDate(new Date(now))) return strings.kiosk.placedToday(time);
  if (day === manilaDate(new Date(now - DAY_MS))) return strings.kiosk.placedYesterday(time);
  return strings.kiosk.placedOn(monthDay.format(at), time);
}
