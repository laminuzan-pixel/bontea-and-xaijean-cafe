"use client";
import Link from "next/link";
import { useState } from "react";
import { Badge, Button, OrderCard, TextField } from "@/app/bontea/ds";
import { leaveInPlace } from "@/app/leaveAnimation";
import { errorMessage, type Result } from "@/lib/errors";
import { formatPeso } from "@/lib/money";
import { strings } from "@/lib/strings";
import { advanceOrderAction, approveProofAction, cancelOrderAction, markPaidAction, proofUrlAction, rejectProofAction } from "../../board-actions";
import { boardStep, type StaffCard } from "../../board/staffCard";
import { Dialog } from "../Dialog";
import { useStaff } from "../StaffShell";

const b = strings.staff.board;
const PAY_LIMIT_MIN = 30; // Unpaid Kiosk Orders cancel themselves then (ordering's UNPAID_LIMIT_MS)
const LATE_MIN = 20; // from here the card warns how long is left

// The four open statuses. The cup fills as the Order moves along.
const COLUMNS = [
  { id: "new", fill: "M11 24h10l-.3 3h-9.4Z", art: "M7 9h18l-2.3 19H9.3Z M6 9h20" },
  { id: "brewing", fill: "M8.3 18h15.4l-1 10H9.3Z", art: "M7 9h18l-2.3 19H9.3Z M6 9h20 M13 2c-1 1.5 1 2.5 0 4 M19 2c-1 1.5 1 2.5 0 4" },
  { id: "ready", fill: "M7.3 11h17.4l-2 17H9.3Z", art: "M7 9h18l-2.3 19H9.3Z M6 9h20 M17 9l3-7 M12 19l3 3 5-6" },
  {
    id: "out_for_delivery",
    fill: "M11 9h10v8H11Z",
    art: "M3 24a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z M21 24a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z M7 24l4-7h10l4 7 M11 9h10v8H11Z",
  },
] as const;
type Status = (typeof COLUMNS)[number]["id"];
type Dlg = { kind: "details" | "proof" | "reject" | "cancel" | "rider"; id: number };

/** Order board (stories 53–69): open Orders by status, polled by the shell; one main action per card, the rest in Details. */
export function Board() {
  const { board, refresh, flash } = useStaff();
  const [tab, setTab] = useState<Status>("new");
  const [dlg, setDlg] = useState<Dlg | null>(null);
  const [text, setText] = useState("");
  const [proofUrl, setProofUrl] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState<number | null>(null);
  const [failed, setFailed] = useState<{ id: number; text: string } | null>(null);

  const show = (kind: Dlg["kind"], id: number) => {
    setDlg({ kind, id });
    setText("");
  };
  async function run(id: number, fn: () => Promise<Result<unknown>>) {
    setBusy(id);
    setFailed(null);
    const r = await fn().catch(() => null);
    setDlg(null);
    if (r?.ok) await refresh().catch(() => {}); // the poll retries
    else setFailed({ id, text: errorMessage(r?.error) ?? strings.kiosk.actionFailed });
    setBusy(null);
  }
  async function openProof(id: number) {
    setDlg({ kind: "proof", id });
    setProofUrl(undefined);
    setFailed(null);
    try {
      setProofUrl(await proofUrlAction(id));
    } catch {
      setDlg(null); // a storage or network failure is not "no image": say so on the card, and let Staff try again
      setFailed({ id, text: b.proofFailed });
    }
  }

  const view = (o: StaffCard) => {
    const no = strings.orderNumber(o.orderNumber);
    const minutes = Math.max(0, Math.floor((board.now - o.placedAt) / 60_000));
    const paid = o.paymentStatus === "paid";
    const submitted = !paid && o.proof?.review === "submitted";
    const rejected = !paid && o.proof?.review === "rejected";
    const late = o.status === "new" && !paid && !submitted && minutes >= LATE_MIN;
    const area = o.fulfillment === "delivery" ? (o.deliveryZoneName ?? "") : "";
    const step = boardStep(o);
    // One action per card: a Payment proof is looked at before it's approved
    const action =
      step?.kind === "review"
        ? { label: b.viewProof, secondary: true, run: () => openProof(o.id) }
        : step?.kind === "markPaid"
          ? { label: b.markPaidCash, run: () => run(o.id, () => markPaidAction(o.id, "cash")) }
          : step?.kind === "advance"
            ? step.to === "out_for_delivery"
              ? { label: b.next.out_for_delivery, run: () => show("rider", o.id) }
              : { label: b.next[step.to], run: () => run(o.id, () => advanceOrderAction(o.id)) }
            : null;
    // Someone who said they'd pay at the counter may scan its QR code instead: marked as cash, the drawer would come up short
    const payQr = step?.kind === "markPaid" ? () => run(o.id, () => markPaidAction(o.id, "qr_transfer")) : null;
    const error = failed?.id === o.id ? failed.text : "";
    const note =
      error ||
      (rejected
        ? b.waitingProof(o.proof?.rejectReason ?? null)
        : submitted
          ? [b.proofToCheck, area].filter(Boolean).join(" · ")
          : late
            ? b.minLeft(Math.max(0, PAY_LIMIT_MIN - minutes))
            : o.riderName
              ? [b.rider(o.riderName), area].filter(Boolean).join(" · ")
              : area);
    return {
      no,
      minutes,
      paid,
      submitted,
      rejected,
      late,
      action,
      payQr,
      note,
      noteCls: error ? "sa-note-error" : rejected || late ? "sa-note-warn" : "",
      who: o.customerName || b.walkIn,
      channel: strings.channels[o.channel],
      how: area ? b.delivery(area) : o.channel === "kiosk" ? b.pickup : o.dineIn ? b.dineIn : b.takeOut,
      howShort: area ? b.deliveryShort : o.channel === "kiosk" ? b.pickup : o.dineIn ? b.dineIn : b.takeOut,
      payState: paid ? ("paid" as const) : submitted ? ("submitted" as const) : rejected ? ("rejected" as const) : ("unpaid" as const),
    };
  };

  const target = dlg && board.open.find((o) => o.id === dlg.id);
  const v = target && view(target);

  return (
    <section className="sa-board" aria-labelledby="sa-board-h">
      <h1 className="k-vh" id="sa-board-h">
        {b.label}
      </h1>
      <div className="sa-status-tabs" role="group" aria-label={b.status}>
        {COLUMNS.map((g) => (
          <button key={g.id} type="button" aria-pressed={tab === g.id} onClick={() => setTab(g.id)}>
            <span>{b.columnsShort[g.id]}</span>
            <strong>{board.open.filter((o) => o.status === g.id).length}</strong>
          </button>
        ))}
      </div>
      <div className="sa-cols">
        {COLUMNS.map((g) => {
          const cards = board.open.filter((o) => o.status === g.id); // oldest first, from openOrders
          return (
            <section key={g.id} className={`sa-col${tab === g.id ? " is-on" : ""}`} aria-label={`${b.columns[g.id]}, ${cards.length}`}>
              <h2 className="sa-col-h">
                <svg className={`sa-cup sa-cup-${g.id}`} viewBox="0 0 32 32" aria-hidden="true">
                  <path className="sa-cup-fill" d={g.fill} />
                  <path className="sa-cup-line" d={g.art} />
                </svg>
                <span>{b.columns[g.id]}</span>
                <span className="sa-col-n">{cards.length}</span>
              </h2>
              <div className="sa-col-scroll">
                {cards.map((o) => {
                  const c = view(o);
                  return (
                    <div key={o.id} ref={leaveInPlace} className={`sa-ordwrap${flash.includes(o.id) ? " is-flash" : ""}`}>
                      <OrderCard
                        number={c.no}
                        customer={c.who}
                        channel={c.channel}
                        fulfillment={c.howShort}
                        time={b.age(c.minutes)}
                        late={c.late}
                        status={o.status}
                        payment={b.method[o.paymentMethod]}
                        paid={c.paid}
                        items={o.lines.map((l) => ({ qty: l.quantity, name: l.drinkName, options: [l.sizeName, ...l.options].join(" · ") }))}
                        total={formatPeso(o.total)}
                        action={c.action?.label}
                        actionVariant={c.action && "secondary" in c.action ? "secondary" : "primary"}
                        actionDisabled={busy === o.id}
                        onAction={c.action?.run}
                      />
                      <div className="sa-ord-foot">
                        <span className={`sa-ord-note ${c.noteCls}`}>{c.note}</span>
                        {c.payQr && (
                          <button type="button" className="sa-link" aria-label={b.markPaidQrFor(c.no)} disabled={busy === o.id} onClick={c.payQr}>
                            {b.markPaidQr}
                          </button>
                        )}
                        <button type="button" className="sa-link" aria-label={b.detailsFor(c.no)} onClick={() => show("details", o.id)}>
                          {b.details}
                        </button>
                      </div>
                    </div>
                  );
                })}
                {cards.length === 0 && <p className="sa-none">{b.empty}</p>}
              </div>
            </section>
          );
        })}
      </div>

      {dlg?.kind === "details" && target && v && (
        <Dialog title={b.orderTitle(v.no)} onClose={() => setDlg(null)}>
          <p className="sa-meta">
            <strong>{v.who}</strong>
            <span>
              {v.channel} · {v.how} · {b.age(v.minutes)}
            </span>
          </p>
          {target.fulfillment === "delivery" && (
            <dl className="sa-contact">
              <dt>{b.address}</dt>
              <dd>{target.address}</dd>
              {target.landmark && (
                <>
                  <dt>{b.landmark}</dt>
                  <dd>{target.landmark}</dd>
                </>
              )}
              <dt>{b.phone}</dt>
              <dd>
                <a href={`tel:${target.phone?.replace(/\s/g, "")}`}>{target.phone}</a>
              </dd>
            </dl>
          )}
          <div className="sa-payline">
            <Badge tone={v.paid ? "forest" : v.rejected ? "danger" : "honey"}>{b.pay(target.paymentMethod, v.payState)}</Badge>
            <strong>{formatPeso(target.total)}</strong>
          </div>
          {v.submitted && (
            <Button variant="ghost" className="sa-act-danger" onClick={() => show("reject", target.id)}>
              {b.reject}
            </Button>
          )}
          {target.proof && (
            <Button variant="ghost" onClick={() => openProof(target.id)}>
              {b.viewProof}
            </Button>
          )}
          <Link className="bt-btn bt-btn-ghost" href={`/staff/slip/${target.id}`} prefetch={false}>
            {b.slip}
          </Link>
          <Button variant="ghost" className="sa-act-danger" onClick={() => show("cancel", target.id)}>
            {b.cancel}
          </Button>
        </Dialog>
      )}

      {dlg?.kind === "proof" && target && v && (
        <Dialog title={b.proofTitle(v.no)} onClose={() => setDlg(null)}>
          {proofUrl === undefined ? (
            <div className="sa-proof-wait" role="status">
              <svg className="k-i sa-spin" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-6.2-8.6" />
              </svg>
              <span>{b.proofLoading}</span>
            </div>
          ) : proofUrl ? (
            <img className="sa-proof" src={proofUrl} alt={b.proofTitle(v.no)} />
          ) : (
            <div className="sa-proof-wait" role="status">
              <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 5h16v14H4Z M3 3l18 18" />
              </svg>
              <span>{b.proofGone}</span>
            </div>
          )}
          <div className="sa-check">
            <span className="k-muted">{b.totalToMatch}</span>
            <strong>{formatPeso(target.total)}</strong>
          </div>
          {v.submitted && (
            <>
              <Button className="sa-main-act" disabled={proofUrl === undefined || busy === target.id} onClick={() => run(target.id, () => approveProofAction(target.id))}>
                {b.approve}
              </Button>
              <Button variant="ghost" className="sa-act-danger" onClick={() => show("reject", target.id)}>
                {b.reject}
              </Button>
            </>
          )}
        </Dialog>
      )}

      {(dlg?.kind === "reject" || dlg?.kind === "cancel") && target && v && (
        <Dialog title={dlg.kind === "reject" ? b.rejectTitle(v.no) : b.cancelTitle(v.no)} onClose={() => setDlg(null)}>
          <div className="ck-zones" role="radiogroup" aria-label={b.reason}>
            {(dlg.kind === "reject" ? b.rejectReasons : b.cancelReasons).map((r) => (
              <button key={r} type="button" className="ck-zone" role="radio" aria-checked={text === r} onClick={() => setText(r)}>
                <span className="ck-radio" aria-hidden="true" />
                <span>{r}</span>
              </button>
            ))}
          </div>
          <Button
            variant="danger"
            disabled={!text.trim() || busy === target.id}
            onClick={() => run(target.id, () => (dlg.kind === "reject" ? rejectProofAction(target.id, text) : cancelOrderAction(target.id, text)))}
          >
            {dlg.kind === "reject" ? b.rejectConfirm : b.cancelConfirm}
          </Button>
        </Dialog>
      )}

      {dlg?.kind === "rider" && target && v && (
        <Dialog title={b.riderTitle(v.no)} onClose={() => setDlg(null)}>
          <TextField label={b.riderName} value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder={b.riderPlaceholder} />
          <Button disabled={!text.trim() || busy === target.id} onClick={() => run(target.id, () => advanceOrderAction(target.id, text.trim()))}>
            {b.next.out_for_delivery}
          </Button>
        </Dialog>
      )}
    </section>
  );
}
