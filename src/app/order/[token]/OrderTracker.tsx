"use client";
import { useEffect, useRef, useState } from "react";
import { Badge, Button, Notice, OrderProgress, StatusBadge } from "@/app/bontea/ds";
import { useSound } from "@/app/chime";
import { cancelOrderAction, orderStatusAction, proofUploadAction, resubmitProofAction } from "@/app/kiosk-actions";
import { KioskHeader } from "@/app/KioskHeader";
import { rememberOrder } from "@/app/kiosk/storage";
import { uploadImage } from "@/app/uploadImage";
import { usePolling } from "@/app/usePolling";
import { errorMessage } from "@/lib/errors";
import { formatPeso } from "@/lib/money";
import { strings } from "@/lib/strings";
import type { CustomerOrder } from "../customerView";
import { orderHeadline, placedWhen } from "../headline";

const k = strings.kiosk;
const POLL_MS = 5_000; // Customer order page (spec: Platform)

type Props = { initial: CustomerOrder; shopName: string; shopAddress: string; header?: { status: { text: string; open: boolean } } };

export function OrderTracker({ initial, shopName, shopAddress, header }: Props) {
  const [o, setO] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const h = orderHeadline(o);
  const no = strings.orderNumber(o.orderNumber);
  const delivery = o.fulfillment === "delivery";
  const paid = o.paymentStatus === "paid";
  const celebrate = o.status === "ready" && !delivery;
  const payChip = k.paidChip(o.paymentMethod === "cash" ? k.cashShort : k.qrTransfer, paid);
  const total = formatPeso(o.total);

  // When the Drinks are ready (or on their way), get the Customer's attention: chime, buzz and the tab title.
  const { chime } = useSound();
  const alertAt = delivery ? "out_for_delivery" : "ready";
  const lastStatus = useRef(o.status);
  useEffect(() => {
    if (o.status === lastStatus.current) return;
    lastStatus.current = o.status;
    if (o.status !== alertAt) return;
    chime();
    navigator.vibrate?.([200, 100, 200]);
    const was = document.title;
    document.title = k.readyTitle(no, delivery);
    return () => void (document.title = was);
  }, [o.status, alertAt, no, delivery, chime]);

  useEffect(() => rememberOrder({ token: o.token, orderNumber: o.orderNumber, placedAt: o.placedAt }), [o.token, o.orderNumber, o.placedAt]);
  const online = usePolling(
    async () => {
      const next = await orderStatusAction(o.token);
      if (next) setO(next);
    },
    POLL_MS,
    !h.finished || o.refundStatus === "due", // keep watching a Cancelled Order until its Refund is marked sent
  );

  async function act(fn: () => Promise<{ ok: true; value: CustomerOrder | null } | { ok: false; error: string }>) {
    setBusy(true);
    setMessage(null);
    try {
      const r = await fn();
      if (r.ok && r.value) setO(r.value);
      else if (!r.ok) setMessage({ text: errorMessage(r.error) ?? k.actionFailed, error: true });
    } catch {
      setMessage({ text: k.actionFailed, error: true });
    } finally {
      setBusy(false);
    }
  }

  const reupload = (file: File | undefined) =>
    file &&
    act(async () => resubmitProofAction(o.token, await uploadImage(file, (type) => proofUploadAction(type, file.size))));

  async function share() {
    const url = window.location.href;
    if (navigator.share) return navigator.share({ title: shopName, url }).catch(() => {});
    const copied = await navigator.clipboard?.writeText(url).then(() => true, () => false);
    setMessage({ text: copied ? k.linkCopied : k.copyThisLink(url), error: false });
  }

  return (
    <div className="k-root">
      <div className="k-cq">
        <KioskHeader shopName={shopName} status={header?.status} />
        <div className="k-wrap" style={{ maxWidth: 1180, paddingTop: 8, paddingBottom: 16 }}>
          <a className="k-back" href="/">
            <BackIcon />
            {k.backToMenu}
          </a>
        </div>
        <div className="k-wrap tk-body">
          <main className="tk-main">
            {!online && <Notice tone="warning">{strings.offline}</Notice>}
            <section className={`k-card tk-status${celebrate ? " tk-ready" : o.status === "cancelled" ? " tk-cancel" : ""}`} aria-live="polite" aria-labelledby="tk-h">
              {celebrate && <Burst />}
              <div className="tk-numrow" style={{ position: "relative" }}>
                <div>
                  <p className="k-over">{k.orderNumberLabel}</p>
                  <p className="tk-no">{no}</p>
                  {!delivery && !h.finished && (
                    <p className="k-muted" style={{ margin: 0, fontSize: 15 }}>
                      {k.orderNumberHelp}
                    </p>
                  )}
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 8 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    <StatusBadge key={o.status} status={o.status} label={strings.orderStatus[o.status]} />
                    <Badge key={payChip} tone={paid ? "forest" : "honey"}>
                      {payChip}
                    </Badge>
                  </div>
                  {!h.finished && (
                    <span className="k-muted" style={{ fontSize: 13 }}>
                      {k.updatesLive}
                    </span>
                  )}
                </div>
              </div>
              <div className="tk-text">
                <h1 className="tk-h" id="tk-h">
                  {h.title}
                </h1>
                {h.body && (
                  <p className="k-body-lg k-muted" style={{ marginTop: 8 }}>
                    {h.body}
                  </p>
                )}
              </div>
              {h.step >= 0 && (
                <div className="tk-prog">
                  <OrderProgress steps={[...h.steps]} current={o.status === "completed" ? h.steps.length : h.step} label={k.progress} />
                </div>
              )}
              {h.deadline && <Notice tone="warning">{k.unpaidNotice(h.deadline)}</Notice>}
              {o.refundStatus && (
                <Notice tone="info" title={o.refundStatus === "due" ? k.refundDue : k.refundSent}>
                  {o.refundStatus === "due" ? k.refundDueBody(total) : k.refundSentBody(total)}
                </Notice>
              )}
              {h.canReupload && (
                <label className="ck-drop tk-drop" aria-disabled={busy || undefined}>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="k-vh"
                    disabled={busy}
                    onChange={(e) => {
                      void reupload(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <span className="ck-drop-ic">
                    <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 15V4 M7 9l5-5 5 5 M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" />
                    </svg>
                  </span>
                  <span>
                    <strong style={{ display: "block", fontSize: 17, lineHeight: "22px" }}>{busy ? k.proofUploading : k.reupload}</strong>
                    <span className="k-muted" style={{ fontSize: 14, lineHeight: "20px" }}>
                      {k.reuploadBody(total)}
                    </span>
                  </span>
                </label>
              )}
              <div className="tk-actions">
                {h.finished && (
                  <a className="bt-btn bt-btn-primary bt-btn-kiosk" href="/">
                    {k.newOrder}
                  </a>
                )}
                <button type="button" className="k-pill" onClick={share}>
                  <svg className="k-i k-i-20" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M15 5a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z M3 12a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z M15 19a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z M8.6 13.5l6.8 4 M15.4 6.5l-6.8 4" />
                  </svg>
                  {k.share}
                </button>
                {h.canCancel && !confirming && (
                  <Button variant="ghost" size="kiosk" disabled={busy} onClick={() => setConfirming(true)}>
                    {k.cancel}
                  </Button>
                )}
              </div>
              {h.canCancel && confirming && (
                <div className="tk-confirm" role="group" aria-labelledby="tk-confirm-q">
                  <p id="tk-confirm-q">{k.confirmCancel}</p>
                  <div className="tk-actions">
                    <Button
                      variant="danger"
                      size="kiosk"
                      disabled={busy}
                      onClick={() => {
                        setConfirming(false);
                        void act(() => cancelOrderAction(o.token));
                      }}
                    >
                      {k.cancelYes}
                    </Button>
                    <Button variant="secondary" size="kiosk" autoFocus onClick={() => setConfirming(false)}>
                      {k.cancelNo}
                    </Button>
                  </div>
                </div>
              )}
              {message &&
                (message.error ? (
                  <Notice tone="danger">{message.text}</Notice>
                ) : (
                  <p className="k-muted tk-msg" role="status">
                    {message.text}
                  </p>
                ))}
            </section>
          </main>

          <aside className="k-card tk-slip" aria-labelledby="tk-slip-h">
            <div className="tk-slip-head">
              <img src="/logo.png" alt="" width={44} height={44} />
              <div>
                <h2 className="k-h2" id="tk-slip-h" style={{ fontSize: 18, lineHeight: "22px" }}>
                  {k.slip}
                </h2>
                <span className="k-muted" style={{ fontSize: 13 }}>
                  {k.shopLine(shopName, shopAddress)}
                </span>
              </div>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, fontSize: 15 }}>
              <strong>{o.customerName ? k.slipWho(no, o.customerName) : no}</strong>
              <span className="k-muted">{placedWhen(o.placedAt)}</span>
            </div>
            <ul className="tk-items">
              {o.lines.map((l) => (
                <li key={l.id} className="tk-item">
                  <span className="tk-qty">{l.quantity}×</span>
                  <span>
                    {l.drinkName}
                    <span className="kb-line-opts" style={{ display: "block" }}>
                      {[l.sizeName, ...l.options].join(" · ")}
                    </span>
                  </span>
                  <span className="k-num">{formatPeso(l.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <div className="kb-sum" style={{ borderTop: 0, paddingTop: 0 }}>
              <div className="kb-sum-row">
                <span>{k.subtotal}</span>
                <span className="k-num">{formatPeso(o.subtotal)}</span>
              </div>
              {o.deliveryFee > 0 && (
                <div className="kb-sum-row">
                  <span>{k.deliveryFee}</span>
                  <span className="k-num">{formatPeso(o.deliveryFee)}</span>
                </div>
              )}
              {o.discount > 0 && (
                <div className="kb-sum-row">
                  <span>{k.discount}</span>
                  <span className="k-num">−{formatPeso(o.discount)}</span>
                </div>
              )}
              <div className="kb-sum-total">
                <span>{k.total}</span>
                <span className="k-num">{total}</span>
              </div>
            </div>
            <div className="tk-meta">
              <Badge tone={paid ? "forest" : "honey"}>{payChip}</Badge>
              <Badge>{delivery ? k.slipDelivery(o.deliveryZoneName ?? "") : k.slipPickup}</Badge>
            </div>
            <p className="k-muted" style={{ margin: 0, fontSize: 13, lineHeight: "18px" }}>
              {strings.staff.slip.notReceipt}
            </p>
          </aside>
        </div>
      </div>
    </div>
  );
}

const BackIcon = () => (
  <svg className="k-i k-i-20" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M19 12H5 M11 6l-6 6 6 6" />
  </svg>
);

// The design system's lime celebration, for Ready for pickup.
const Burst = () => (
  <svg className="tk-burst" viewBox="0 0 180 150" aria-hidden="true">
    <g fill="#99c128">
      <path d="M120 34c8-14 26-18 36-14-2 12-16 22-36 14Z" />
      <path d="M150 76c14-6 28 2 30 10-10 6-26 4-30-10Z" />
      <path d="M96 14c2-12 14-18 22-16 0 10-10 18-22 16Z" />
    </g>
    <g fill="#1c723f">
      <path d="M136 56c10-4 20 2 22 8-8 4-18 2-22-8Z" />
      <path d="M108 58c-2-10 6-18 12-18 2 8-4 16-12 18Z" />
    </g>
    <circle cx="88" cy="40" r="3" fill="#99c128" />
    <circle cx="164" cy="44" r="3" fill="#1c723f" />
    <circle cx="132" cy="96" r="3" fill="#99c128" />
  </svg>
);
