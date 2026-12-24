import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderSlip } from "@/app/OrderSlip";
import { SlipPrint } from "@/app/SlipPrint";
import { slipReceipts } from "@/app/slipReceipt";
import { db } from "@/db/client";
import { requireStaff } from "@/lib/auth";
import { strings } from "@/lib/strings";
import { orderById } from "@/modules/ordering";
import { shopOnce } from "@/lib/shop";

const s = strings.staff.slip;

/** Order slip for Staff to view or print (story 68). Printing leaves only the paper (staff.css). */
export default async function OrderSlipPage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id)) notFound();
  const [o, shop] = await Promise.all([orderById(db, id), shopOnce()]);
  if (!o) notFound();
  return (
    <section className="sa-slip-view" aria-label={s.label(strings.orderNumber(o.orderNumber))}>
      <div className="sa-slip-bar">
        <Link className="sa-slip-back" href="/staff/board">
          <svg className="k-i k-i-20" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M19 12H5 M11 6l-6 6 6 6" />
          </svg>
          {s.back}
        </Link>
        <SlipPrint receipts={slipReceipts(o, shop)} className="bt-btn bt-btn-primary">
          {s.print}
        </SlipPrint>
      </div>
      <OrderSlip o={o} shop={shop} />
    </section>
  );
}
