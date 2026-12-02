import { formatPeso } from "@/lib/money";
import { strings } from "@/lib/strings";
import type { OrderDetails } from "@/modules/ordering";

const s = strings.staff.slip;
const k = strings.kiosk;
const b = strings.staff.board;
const placed = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" });

/** The Order slip, for Staff (view/print) and the Owner's Order lookup. Styles: staff.css (sa-paper), which prints it at receipt width. */
export function OrderSlip({ o, shop }: { o: OrderDetails; shop: { name: string; address: string; vatRegistered: boolean } }) {
  const how = o.fulfillment === "delivery" ? k.slipDelivery(o.deliveryZoneName ?? "") : o.channel === "kiosk" ? k.slipPickup : o.dineIn ? b.dineIn : b.takeOut;
  return (
    <article className="sa-paper">
      <header className="sa-paper-head">
        <img src="/logo.png" alt="" width={84} height={84} />
        <strong>{shop.name}</strong>
        {shop.address && <span>{shop.address}</span>}
        <span>{shop.vatRegistered ? s.vatNote : s.nonVatNote}</span>
      </header>
      <div className="sa-paper-no">
        <strong>{strings.orderNumber(o.orderNumber)}</strong>
        <span>
          {s.placed} {placed.format(o.placedAt)}
        </span>
      </div>
      <p>{[o.customerName, o.channel === "kiosk" ? b.kiosk : b.counter, how].filter(Boolean).join(" · ")}</p>
      <ul className="sa-paper-lines">
        {o.lines.map((l) => (
          <li key={l.id}>
            <strong>{l.quantity}×</strong>
            <span>
              <strong>{l.drinkName}</strong>
              {/* the word joiner keeps "+₱15" on one line */}
              <span className="sa-paper-opts">{[l.sizeName, ...l.options.map((x) => (x.price ? `${x.optionName} +⁠${formatPeso(x.price)}` : x.optionName))].join(" · ")}</span>
              {l.seniorPwd && <span className="sa-paper-holder">{s.holdersDrink}</span>}
            </span>
            <span className="sa-paper-num">{formatPeso(l.lineTotal)}</span>
          </li>
        ))}
      </ul>
      <dl className="sa-paper-sum">
        <div>
          <dt>{k.subtotal}</dt>
          <dd>{formatPeso(o.subtotal)}</dd>
        </div>
        {o.deliveryFee > 0 && (
          <div>
            <dt>{k.deliveryFee}</dt>
            <dd>{formatPeso(o.deliveryFee)}</dd>
          </div>
        )}
        {o.discount > 0 && (
          <div>
            <dt>{k.discount}</dt>
            <dd>−{formatPeso(o.discount)}</dd>
          </div>
        )}
        <div className="sa-paper-total">
          <dt>{k.total}</dt>
          <dd>{formatPeso(o.total)}</dd>
        </div>
      </dl>
      {o.seniorPwdName && <p>{s.seniorPwd(o.seniorPwdName, o.seniorPwdId ?? "")}</p>}
      <p>
        {[
          k.paidChip(o.paymentMethod === "cash" ? k.cash : k.qrTransfer, o.paymentStatus === "paid"),
          o.status === "cancelled" && `${b.cancelled}: ${o.cancelReason ?? ""}`,
          o.refundStatus && (o.refundStatus === "due" ? b.refundDue : b.refundSent),
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      <p className="sa-paper-note">{s.notReceipt}</p>
    </article>
  );
}
