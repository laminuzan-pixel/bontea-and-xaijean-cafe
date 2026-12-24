"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/app/bontea/ds";
import { formatPeso } from "@/lib/money";
import { strings } from "@/lib/strings";
import { KioskHeader } from "../KioskHeader";
import { connectPrinter, PaperSelect, printOnTablet, useConnectedPrinter } from "../SlipPrint";
import { usePolling, whileOpen } from "../usePolling";
import { useWakeLock } from "../useWakeLock";
import { KioskApp, type KioskData, type PlacedOrder } from "./KioskApp";
import { saveCart, saveCheckout } from "./storage";
import "./tablet.css";

const k = strings.kiosk;
const t = k.tablet;
const p = strings.staff.slip.printer;
const REFRESH_MS = 60_000; // how old Sold out, prices and the pause can get
const IDLE_MS = 2 * 60_000; // no touch for this long: the Customer walked away
const PLACED_MS = 20_000; // how long an Order number stays up

/**
 * The Kiosk on the shop's own tablet, which Customers share. Each Order prints its slip, then the tablet forgets that
 * Customer and starts over, as it does when someone walks away. It never reloads the page itself: Chrome forgets the
 * Bluetooth printer when it does. `closed`: the closed or paused screen, when there is no menu to show.
 */
export function KioskTablet({ data, closed, untilOpenMs }: { data: KioskData | null; closed: React.ReactNode; untilOpenMs: number | null }) {
  const router = useRouter();
  const [screen, setScreen] = useState<"order" | "clear" | PlacedOrder>("order");
  const startOver = useCallback(() => setScreen("clear"), []);
  useWakeLock();

  const online = usePolling(
    async () => {
      // Next turns a refresh that fails into a page load, which would show Chrome's error page or ours. So try the page first.
      const { ok, status } = await fetch("/", { method: "HEAD", cache: "no-store" });
      if (!ok) throw new Error(`The Kiosk answered ${status}`);
      router.refresh();
    },
    whileOpen(REFRESH_MS, untilOpenMs),
    true,
  );

  useEffect(() => {
    const wait = () => window.setTimeout(startOver, IDLE_MS);
    let timer = wait(); // from the start: a reload can bring back a cart nobody is at
    const touched = () => {
      clearTimeout(timer);
      timer = wait();
    };
    window.addEventListener("pointerdown", touched);
    window.addEventListener("input", touched);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", touched);
      window.removeEventListener("input", touched);
    };
  }, [startOver]);

  useEffect(() => {
    if (typeof screen === "string") return;
    const timer = setTimeout(startOver, PLACED_MS);
    return () => clearTimeout(timer);
  }, [screen, startOver]);

  // Forget the Customer. Their screens are gone by now, so nothing can save the cart or name back after this.
  useEffect(() => {
    if (screen === "order") return;
    saveCart([]);
    saveCheckout(null);
    history.replaceState(null, "", "/");
    window.scrollTo(0, 0);
  }, [screen]);
  // The menu comes back only once the address is clean, or it would open on the last Customer's step.
  const atMenu = useSearchParams().toString() === "";
  useEffect(() => {
    if (screen === "clear" && atMenu) setScreen("order");
  }, [screen, atMenu]);

  function placed(order: PlacedOrder) {
    if (order.receipts) printOnTablet(order.receipts);
    setScreen(order);
  }

  return (
    <>
      {!online && (
        <div className="kt-bar" role="status">
          {strings.offline}
        </div>
      )}
      <PrinterBar />
      {typeof screen === "object" ? (
        <OrderPlaced order={screen} shopName={data?.shopName} onDone={startOver} />
      ) : screen === "clear" ? null : data ? (
        <KioskApp {...data} tablet={{ placed }} />
      ) : (
        closed
      )}
    </>
  );
}

/** For Staff, and only while there's no working printer: Customers can't touch the settings, and Staff see when it needs them. */
function PrinterBar() {
  const printer = useConnectedPrinter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function connect() {
    setBusy(true);
    const why = await connectPrinter();
    setError(why === p.btUnsupported ? t.unsupported : why === p.btNoWrite ? t.noWrite : why); // the others name Staff app settings
    setBusy(false);
  }
  if (printer && !busy) return null;
  return (
    <div className="kt-bar">
      <p role="status">
        <strong>{t.printerTitle}</strong> {error || t.printerHelp}
      </p>
      <PaperSelect />
      <Button disabled={busy} onClick={connect}>
        {busy ? t.connecting : t.connect}
      </Button>
    </div>
  );
}

function OrderPlaced({ order, shopName, onDone }: { order: PlacedOrder; shopName?: string; onDone: () => void }) {
  const printer = useConnectedPrinter(); // no printer, or this slip didn't reach it: don't leave them waiting for paper
  const total = formatPeso(order.total);
  return (
    <div className="k-root">
      <div className="k-cq">
        <KioskHeader shopName={shopName} tablet />
        <main className="k-wrap cl-body">
          <div className="cl-card k-card" role="status">
            <p className="k-over">{k.orderNumberLabel}</p>
            <p className="tk-no">{strings.orderNumber(order.orderNumber)}</p>
            <h1 className="cl-h">{printer ? t.placedTitle : k.status.payAtCounter}</h1>
            <p className="k-body-lg k-muted">{printer ? t.placedBody(total) : t.noSlipBody(total)}</p>
            <Button size="kiosk-lg" onClick={onDone}>
              {t.done}
            </Button>
          </div>
        </main>
      </div>
    </div>
  );
}
