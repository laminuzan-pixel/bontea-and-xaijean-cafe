import { notFound } from "next/navigation";
import { Notice, StatusBadge } from "@/app/bontea/ds";
import { OrderSlip } from "@/app/OrderSlip";
import { SlipPrint } from "@/app/SlipPrint";
import { slipReceipts } from "@/app/slipReceipt";
import { db } from "@/db/client";
import { requireOwner } from "@/lib/auth";
import { formatPeso } from "@/lib/money";
import { strings } from "@/lib/strings";
import { orderById } from "@/modules/ordering";
import { shopOnce } from "@/lib/shop";
import { I, Ic } from "../../icons";
import { ProofButton } from "./ProofButton";
import "../../../../staff/staff.css";

const o = strings.admin.ordersPage;
const v = strings.admin.orderView;
const r = strings.admin.reports;

/** One Order for the Owner (canvas Admin › One Order): its status, a Refund due notice, and the Order slip, which prints alone. */
export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  await requireOwner();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id)) notFound();
  const [x, shop] = await Promise.all([orderById(db, id), shopOnce()]);
  if (!x) notFound();
  return (
    <div className="ad-order">
      <div className="ad-order-bar">
        <a className="sa-slip-back" href="/admin/orders">
          <Ic d={I.back} size={20} />
          {o.back}
        </a>
        <SlipPrint receipts={slipReceipts(x, shop)} className="bt-btn bt-btn-primary">
          <Ic d={I.print} size={20} />
          {v.print}
        </SlipPrint>
      </div>
      <div className="ad-order-grid">
        <aside className="ad-order-side">
          <div className="ad-card ad-ostatus">
            <p className="ad-over">{v.status}</p>
            <StatusBadge status={x.status} label={strings.orderStatus[x.status]} />
            <dl className="ad-dl">
              <div>
                <dt>{o.channel}</dt>
                <dd>{x.channel === "kiosk" ? strings.admin.salesHome.kiosk : strings.admin.salesHome.counter}</dd>
              </div>
              <div>
                <dt>{o.payment}</dt>
                <dd>{v.payShort(x.paymentMethod === "cash" ? r.cash : r.qr, x.paymentStatus === "paid")}</dd>
              </div>
              {x.riderName && (
                <div>
                  <dt>{v.rider}</dt>
                  <dd>{x.riderName}</dd>
                </div>
              )}
            </dl>
            {x.proof && <ProofButton orderId={x.id} orderNo={strings.orderNumber(x.orderNumber)} total={x.total} />}
          </div>
          {x.refundStatus === "due" && (
            <div className="ad-card ad-orefund">
              <Notice tone="danger" title={v.refundTitle(formatPeso(x.total))}>
                {v.refundBody(x.cancelReason ?? "")}
              </Notice>
            </div>
          )}
        </aside>
        <OrderSlip o={x} shop={shop} />
      </div>
    </div>
  );
}
