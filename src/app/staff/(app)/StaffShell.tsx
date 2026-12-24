"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, use, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "@/app/bontea/ds";
import { dingDong, useSound } from "@/app/chime";
import { OrderSlip } from "@/app/OrderSlip";
import { autoPrintOn, PrinterSettings, printSlip } from "@/app/SlipPrint";
import { slipReceipts } from "@/app/slipReceipt";
import { useAutoScrollbars } from "@/app/useAutoScrollbars";
import { usePolling } from "@/app/usePolling";
import { errorMessage } from "@/lib/errors";
import { strings } from "@/lib/strings";
import { switchStaffAction } from "../actions";
import { boardAction, refundSentAction, setKioskPausedAction, slipAction } from "../board-actions";
import { Dialog, DialogHost } from "./Dialog";
import { StaffTabs } from "./StaffTabs";

const t = strings.staff;
const b = t.board;
const pr = t.slip.printer;
const POLL_MS = 5_000; // Order board (spec: Platform)
const MAX_IDLE_POLL_MS = 24 * 60 * 60_000; // browser timers can't wait past ~24 days; a closed day checks once a day
const FLASH_MS = 8_000;

export type BoardData = Extract<Awaited<ReturnType<typeof boardAction>>, { changed: true }>;
type RungUp = { id: number; orderNumber: number };

/**
 * Every 5 s, except while the shop is closed by Opening hours: then not at all until just after opening, even with
 * Orders still open, so Neon's compute can sleep overnight (ADR 0001). No Kiosk Order can arrive while closed, and a
 * tap or a Staff action still refreshes the board.
 */
const pollMs = (d: BoardData) => (d.untilOpenMs === null ? POLL_MS : Math.min(MAX_IDLE_POLL_MS, d.untilOpenMs + 1_000));

const StaffContext = createContext<{
  board: BoardData;
  refresh: () => Promise<void>;
  flash: number[];
  setTicketOpen: (open: boolean) => void;
  autoPrint: (order: Promise<RungUp | null>) => void;
} | null>(null);

export function useStaff() {
  const staff = use(StaffContext);
  if (!staff) throw new Error("useStaff needs StaffShell");
  return staff;
}

/**
 * The Staff app frame on both tabs. It polls the Order board data (open Orders, Done today, Kiosk paused) so the tab
 * count, Refund due dot and pause state stay live; the Order board reads the same data. Every new Order, from the Kiosk
 * or a POS, rings the doorbell on every tab and flashes on the Order board; a toast names the ones not rung up here.
 * Also prints Order slips as the POS rings Orders up, when this tablet is set to (Printer dialog).
 */
export function StaffShell(props: { staffName: string; shopName: string; initial: BoardData; children: React.ReactNode }) {
  const path = usePathname();
  const view = path.startsWith("/staff/board") ? "board" : path.startsWith("/staff/slip") ? "slip" : "pos";
  const [data, setData] = useState(props.initial);
  const [flash, setFlash] = useState<number[]>([]);
  const [arrived, setArrived] = useState("");
  const [ticketOpen, setTicketOpen] = useState(false);
  const [dialog, setDialog] = useState<null | "staff" | "done" | "printer">(null);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [pausing, setPausing] = useState(false);
  const [slip, setSlip] = useState<Awaited<ReturnType<typeof slipAction>> | null>(null); // the last one printed from here
  const [unprinted, setUnprinted] = useState<(RungUp & { why: string }) | null>(null);
  const seen = useRef(new Set(props.initial.open.map((o) => o.id)));
  const sound = useSound(dingDong);
  useAutoScrollbars();

  // Counter tablets stay awake so new Orders are never missed; the browser drops the lock when hidden, so re-take it.
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const take = () => {
      if (document.visibilityState === "visible") navigator.wakeLock?.request("screen").then((l) => (lock = l), () => {});
    };
    take();
    document.addEventListener("visibilitychange", take);
    return () => {
      document.removeEventListener("visibilitychange", take);
      void lock?.release();
    };
  }, []);

  async function refresh() {
    const next = await boardAction(data.version);
    if (!next.changed) return setData((d) => ({ ...d, now: next.now, kioskPaused: next.kioskPaused, untilOpenMs: next.untilOpenMs }));
    const fresh = next.open.filter((o) => !seen.current.has(o.id));
    next.open.forEach((o) => seen.current.add(o.id));
    if (fresh.length) {
      const ids = fresh.map((o) => o.id);
      const others = fresh.filter((o) => !o.mine); // the POS already says "paid" for one rung up here
      const text = others.map((o) => b.newOrder(o.channel === "kiosk" ? b.kiosk : b.counter, strings.orderNumber(o.orderNumber))).join(". ");
      sound.chime();
      if (text) setArrived(text);
      setFlash((f) => [...f, ...ids]);
      setTimeout(() => {
        setFlash((f) => f.filter((id) => !ids.includes(id)));
        setArrived((a) => (a === text ? "" : a));
      }, FLASH_MS);
    }
    setData(next);
  }
  const online = usePolling(refresh, pollMs(data), true);

  // Asleep until opening: any tap wakes the board, in case the Owner moved Opening hours earlier overnight.
  const asleep = pollMs(data) !== POLL_MS;
  useEffect(() => {
    if (!asleep) return;
    const wake = () => void refresh().catch(() => {});
    window.addEventListener("click", wake);
    return () => window.removeEventListener("click", wake);
  }, [asleep]);

  // A tab change shows fresh data at once, and the phone's current-order sheet closes.
  useEffect(() => {
    setTicketOpen(false);
    refresh().catch(() => {}); // the poll retries and shows the offline banner
  }, [view]);
  useEffect(() => setDialog(null), [path]); // Done today stays up until the slip opened from it is there

  /** Prints an Order's slip, even one still being saved (null: it wasn't). Call it straight from the tap (see printSlip). */
  async function printOrder(order: Promise<RungUp | null>) {
    const receipts = order.then(async (o) => {
      if (!o) return null;
      const s = await slipAction(o.id).catch(() => {
        throw new Error(pr.notLoaded);
      });
      flushSync(() => setSlip(s)); // Browser print prints what's on the page
      return slipReceipts(s.o, s.shop);
    });
    const why = await printSlip(receipts);
    const o = await order;
    if (o && why) setUnprinted({ ...o, why });
  }
  const autoPrint = (order: Promise<RungUp | null>) => {
    if (autoPrintOn()) void printOrder(order);
  };

  async function togglePause() {
    setPausing(true);
    await setKioskPausedAction(!data.kioskPaused).catch(() => {});
    await refresh().catch(() => {});
    setPausing(false);
  }

  const paused = data.kioskPaused;
  const pauseLong = paused ? t.resumeKiosk : t.pauseKiosk;
  const refunds = data.done.filter((o) => o.refundStatus === "due").length;
  const initial = props.staffName.trim().charAt(0).toUpperCase();

  return (
    <StaffContext value={{ board: data, refresh, flash, setTicketOpen, autoPrint }}>
      <DialogHost value={host}>
        <div className={`k-root sa sa-a sa-view-${view}${ticketOpen ? " is-ticket-open" : ""}`}>
          <div className="k-cq">
            <div className="sa-app">
              <header className="sa-brand">
                <img src="/logo.png" alt="" width={44} height={44} />
                <span className="sa-brand-txt">
                  <strong>{props.shopName}</strong>
                  <span>{t.tabs.label}</span>
                </span>
                <img className="sa-brand-xj" src="/logo-xaijean.png" alt="" width={44} height={44} />
              </header>

              <StaffTabs view={view} openCount={data.open.length} />

              <div className="sa-tools">
                <button type="button" className="sa-tool sa-pause" aria-pressed={paused} aria-label={pauseLong} disabled={pausing} onClick={togglePause}>
                  <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
                    <path d={paused ? "M7 4v16l13-8Z" : "M8 5v14 M16 5v14"} />
                  </svg>
                  <span className="sa-short">{paused ? t.resumeKioskShort : t.pauseKioskShort}</span>
                  <span className="sa-long">{pauseLong}</span>
                </button>
                <button type="button" className="sa-tool sa-done" aria-label={t.doneTodayLabel(refunds)} onClick={() => setDialog("done")}>
                  <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z M8 12.5l3 3 5-6" />
                  </svg>
                  <span className="sa-tool-label">{b.doneToday}</span>
                  {refunds > 0 && <span className="sa-due" aria-hidden="true" />}
                </button>
                <button type="button" className="sa-tool sa-printer" aria-label={pr.setup} onClick={() => setDialog("printer")}>
                  <PrinterIcon />
                </button>
                <button type="button" className="sa-tool sa-who" aria-label={t.whoLabel(props.staffName)} onClick={() => setDialog("staff")}>
                  <span className="sa-avatar" aria-hidden="true">
                    {initial}
                  </span>
                  <span className="sa-tool-label">{props.staffName}</span>
                </button>
              </div>

              <div className="sa-alerts" aria-live="assertive">
                {!online && (
                  <div className="sa-alert sa-alert-offline">
                    <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M3 3l18 18 M5 12a10 10 0 0 1 3-2 M16 10.5a10 10 0 0 1 3 1.5 M8.5 16a5 5 0 0 1 7 0 M12 20h.01" />
                    </svg>
                    <span>{strings.offline}</span>
                  </div>
                )}
                {!sound.on && (
                  <div className="sa-alert sa-alert-sound">
                    <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M4 9v6h4l5 4V5L8 9Z M17 9a4 4 0 0 1 0 6" />
                    </svg>
                    <span>{b.tapForSound}</span>
                  </div>
                )}
                {unprinted && view !== "slip" && (
                  <div className="sa-alert sa-alert-print">
                    <PrinterIcon />
                    <span>
                      {pr.notPrinted(strings.orderNumber(unprinted.orderNumber))} {unprinted.why}
                    </span>
                    <button
                      type="button"
                      className="sa-link"
                      onClick={() => {
                        setUnprinted(null); // one tap, one slip
                        void printOrder(Promise.resolve(unprinted));
                      }}
                    >
                      {pr.again}
                    </button>
                    <button type="button" className="sa-link" onClick={() => setUnprinted(null)}>
                      {t.close}
                    </button>
                  </div>
                )}
              </div>

              <main className="sa-main">{props.children}</main>
            </div>
          </div>
          <div ref={setHost} />
          {/* After the dialog host, so a new-order toast shows above an open dialog too */}
          <div aria-live="assertive">
            {arrived && (
              <div className="sa-alert sa-alert-new sa-toast">
                <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 10a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7 M10 21h4" />
                </svg>
                <span>{arrived}</span>
              </div>
            )}
          </div>
          {/* On paper only; a slip's own page prints that one */}
          {slip && view !== "slip" && (
            <div className="sa-autoslip">
              <OrderSlip o={slip.o} shop={slip.shop} />
            </div>
          )}
        </div>

        {dialog === "staff" && (
          <Dialog title={props.staffName} onClose={() => setDialog(null)}>
            <p className="k-muted sa-p">{t.staffMenuBody(props.staffName)}</p>
            <Button variant="secondary" disabled={pausing} onClick={togglePause}>
              {pauseLong}
            </Button>
            <Button variant="ghost" onClick={() => setDialog("printer")}>
              {pr.setup}
            </Button>
            <form action={switchStaffAction}>
              <Button type="submit" variant="ghost" block>
                {t.switchStaff}
              </Button>
            </form>
            <a className="bt-btn bt-btn-ghost" href="/staff/end-shift">
              {t.pos.endShift}
            </a>
          </Dialog>
        )}
        {dialog === "done" && <DoneToday done={data.done} onClose={() => setDialog(null)} onChange={refresh} />}
        {dialog === "printer" && (
          <Dialog title={pr.setup} onClose={() => setDialog(null)}>
            <PrinterSettings auto />
          </Dialog>
        )}
      </DialogHost>
    </StaffContext>
  );
}

function PrinterIcon() {
  return (
    <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 9V3h10v6 M7 17H4v-7h16v7h-3 M7 14h10v7H7Z" />
    </svg>
  );
}

function DoneToday({ done, onClose, onChange }: { done: BoardData["done"]; onClose: () => void; onChange: () => Promise<void> }) {
  const [busy, setBusy] = useState<number | null>(null);
  const [failed, setFailed] = useState<{ id: number; text: string } | null>(null);
  async function refundSent(id: number) {
    setBusy(id);
    setFailed(null);
    const r = await refundSentAction(id).catch(() => null);
    if (!r?.ok) setFailed({ id, text: errorMessage(r?.error) ?? strings.kiosk.actionFailed });
    await onChange().catch(() => {});
    setBusy(null);
  }
  return (
    <Dialog title={b.doneToday} onClose={onClose}>
      {done.length === 0 && <p className="sa-none">{b.noneDone}</p>}
      {done.map((o) => (
        <div key={o.id} className="sa-done-row">
          <span>
            <strong>
              {strings.orderNumber(o.orderNumber)} · {o.status === "completed" ? b.completed : `${b.cancelled}${o.cancelReason ? `: ${o.cancelReason}` : ""}`}
            </strong>
            <span>{[o.customerName || b.walkIn, o.refundStatus === "due" ? b.refundDue : o.refundStatus === "sent" ? b.refundSent : ""].filter(Boolean).join(" · ")}</span>
            {failed?.id === o.id && (
              <span className="sa-note-error" role="alert">
                {failed.text}
              </span>
            )}
          </span>
          <span className="sa-done-links">
            {/* Not a page load: that would mute the doorbell and forget the Bluetooth printer */}
            <Link className="sa-link" href={`/staff/slip/${o.id}`} prefetch={false}>
              {b.slip}
            </Link>
            {o.refundStatus === "due" && (
              <Button variant="secondary" disabled={busy === o.id} onClick={() => refundSent(o.id)}>
                {b.markRefundSent}
              </Button>
            )}
          </span>
        </div>
      ))}
    </Dialog>
  );
}
