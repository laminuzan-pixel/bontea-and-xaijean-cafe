"use client";
import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { strings } from "@/lib/strings";
import { Button, Notice } from "./bontea/ds";
import { escposImage, LOGO_DOTS, type Paper } from "./slipReceipt";

const p = strings.staff.slip.printer;
type Method = keyof typeof p.methods;
/** `auto`: the Staff app prints each Order's slip as the POS rings it up. */
type Settings = { method: Method; paper: Paper; auto: boolean };
/** A slip as ESC/POS bytes (base64) per paper size, from slipReceipts(). */
type Receipts = Record<Paper, string>;
const KEY = "printer";
const DEFAULTS: Settings = { method: "browser", paper: "80", auto: false };

// Thermal printers' usual BLE "serial" services (0x18F0 is the VOZY P50's); the picker lists only devices advertising one.
const SERVICES: (number | string)[] = [0x18f0, "e7810a71-73ae-499d-8c15-faa9aef0c3f2", 0xff00, "49535343-fe7d-4ae5-8fa9-9fafd205e455"];
// shortcut: 20-byte writes fit the smallest BLE packet; slow-ish (~2s a slip) but safe on every printer. Raise if prints lag.
const CHUNK = 20;

// Just the slice of Web Bluetooth used here (TypeScript's DOM types don't include it).
type Characteristic = {
  properties: { write: boolean; writeWithoutResponse: boolean };
  writeValueWithResponse(v: Uint8Array): Promise<void>;
  writeValueWithoutResponse(v: Uint8Array): Promise<void>;
};
type Server = { getPrimaryServices(): Promise<{ getCharacteristics(): Promise<Characteristic[]> }[]> };
type Device = { name?: string; gatt?: { connect(): Promise<Server> } };
type Bluetooth = { requestDevice(o: { filters: { services: (number | string)[] }[]; optionalServices: (number | string)[] }): Promise<Device> };

let printer: Device | null = null; // kept until the page reloads, so the picker shows once per page
let lost = false; // the last slip didn't reach it
let sending: Promise<void> = Promise.resolve(); // the last slip handed to the Bluetooth printer

const logos = new Map<Paper, Promise<Uint8Array>>();

/** The shop logo as printer dots, made once per paper size; empty if it can't load (the receipt prints without it). */
function logo(paper: Paper) {
  if (!logos.has(paper))
    logos.set(
      paper,
      (async () => {
        const img = new Image();
        img.src = "/logo.png";
        await img.decode();
        const w = LOGO_DOTS[paper];
        const h = Math.round((img.naturalHeight * w) / img.naturalWidth);
        const ctx = Object.assign(document.createElement("canvas"), { width: w, height: h }).getContext("2d")!;
        ctx.fillStyle = "#ffffff"; // transparent corners print as paper, not black
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        const { data } = ctx.getImageData(0, 0, w, h);
        // the curve (^2.5) darkens the logo's greens so its lettering prints solid instead of speckled
        const grey = Array.from({ length: w * h }, (_, i) => 255 * ((0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]) / 255) ** 2.5);
        return escposImage(grey, w, h);
      })().catch(() => {
        logos.delete(paper);
        return new Uint8Array();
      }),
    );
  return logos.get(paper)!;
}

/** The slip's receipt with the logo on top. */
async function withLogo(b64: string, paper: Paper) {
  const receipt = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  // the image goes after the receipt's ESC @ (which would clear it from the printer's buffer)
  return Uint8Array.from([...receipt.slice(0, 2), ...(await logo(paper)), ...receipt.slice(2)]);
}

function load(): Settings {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>;
    return { method: v.method && v.method in p.methods ? v.method : DEFAULTS.method, paper: v.paper === "58" ? "58" : DEFAULTS.paper, auto: v.auto === true };
  } catch {
    return DEFAULTS;
  }
}

// One copy for the page, so the slip's settings, the Staff app's Printer dialog and auto-print always agree.
let settings: Settings | undefined;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

const current = () => (settings ??= load());
const useSettings = () => useSyncExternalStore(subscribe, current, () => DEFAULTS);
/** Whether this tablet prints each Order as it's placed. */
export const autoPrintOn = () => current().auto;
const connected = () => (lost ? null : printer);
/** The Bluetooth printer slips go to. Null before one is picked, and once a slip didn't reach it. */
export const useConnectedPrinter = () => useSyncExternalStore(subscribe, connected, () => null);

function change(next: Partial<Settings>) {
  settings = { ...current(), ...next };
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // blocked storage: the choice lasts until the page reloads
  }
  notify();
}

/** Chrome's printer picker. Call it straight from a tap: it needs the user gesture. */
async function pickPrinter() {
  const bt = (navigator as Navigator & { bluetooth?: Bluetooth }).bluetooth;
  if (!bt) throw new Error(p.btUnsupported);
  printer = await bt.requestDevice({ filters: SERVICES.map((s) => ({ services: [s] })), optionalServices: SERVICES });
  lost = false;
  notify();
  return printer;
}

/** `receipt` is a promise so the printer picker opens straight from the tap. */
async function bluetoothPrint(receipt: Promise<Uint8Array | null>) {
  const device = connected() ?? (await pickPrinter()); // pick again after one that failed
  // One slip at a time: the next Order can be rung up while this one still prints.
  sending = sending.catch(() => {}).then(() => send(device, receipt));
  return sending;
}

async function send(device: Device, receipt: Promise<Uint8Array | null>) {
  const bytes = await receipt;
  if (!bytes) return;
  try {
    const server = await device.gatt!.connect();
    let target: Characteristic | undefined;
    for (const service of await server.getPrimaryServices()) {
      target = (await service.getCharacteristics()).find((c) => c.properties.write || c.properties.writeWithoutResponse);
      if (target) break;
    }
    if (!target) throw new Error(p.btNoWrite);
    for (let i = 0; i < bytes.length; i += CHUNK) {
      const chunk = bytes.slice(i, i + CHUNK);
      // with-response writes let the printer pace us, so its buffer can't overflow
      await (target.properties.write ? target.writeValueWithResponse(chunk) : target.writeValueWithoutResponse(chunk));
    }
    if (printer === device) reached(true);
  } catch (e) {
    if (printer === device) reached(false);
    throw e;
  }
}

function reached(ok: boolean) {
  if (lost === !ok) return;
  lost = !ok;
  notify();
}

/** The Kiosk tablet's "Connect printer", from a tap. It opens the connection too, so a printer that won't work says so now, not at the first Order. */
export async function connectPrinter(): Promise<string> {
  try {
    await pickPrinter();
    await bluetoothPrint(Promise.resolve(new Uint8Array()));
    return "";
  } catch (e) {
    return whyNot(e);
  }
}

/**
 * Prints a slip on the Kiosk tablet, over Bluetooth only: the other ways open a window in front of the Customer, and so
 * would Chrome's picker, so without a printer it does nothing. One that failed is tried again with every slip, and every
 * slip gets a second try, as no Staff is there to tap Print again.
 */
export function printOnTablet(receipts: Receipts) {
  const device = printer;
  if (!device) return;
  const { paper } = current();
  const receipt = withLogo(receipts[paper], paper);
  sending = sending
    .catch(() => {})
    .then(() => send(device, receipt))
    .catch(() => send(device, receipt));
  sending.catch(() => {}); // useConnectedPrinter tells the tablet
}

/** What to tell Staff: our own messages, never the browser's. "" when they closed the printer picker. */
function whyNot(e: unknown): string {
  const message = e instanceof Error ? e.message : "";
  if (/cancel/i.test(message)) return "";
  return Object.values<unknown>(p).includes(message) ? message : p.btFailed;
}

/**
 * Prints a slip with this tablet's printer settings: Browser print (window.print), a Bluetooth printer (Web Bluetooth,
 * Chrome on Android) or the RawBT app. Call it straight from the tap, with a promise if the slip isn't ready yet
 * (null: nothing to print after all). Resolves to what to tell Staff if it didn't print, else "".
 */
export async function printSlip(slip: Promise<Receipts | null>): Promise<string> {
  const { method, paper } = current();
  try {
    if (method === "browser") {
      if (!(await slip)) return "";
      document.documentElement.dataset.paper = paper;
      window.print();
      return "";
    }
    const receipt = slip.then((r) => r && withLogo(r[paper], paper));
    receipt.catch(() => {}); // it can fail while an earlier slip still prints; it's reported when its turn comes
    if (method === "bluetooth") {
      await bluetoothPrint(receipt);
      return "";
    }
    const bytes = await receipt;
    if (!bytes) return "";
    // Chrome opens another app only just after a tap; any later and it drops the link without a word.
    if (navigator.userActivation?.isActive === false) throw new Error(p.tooSlow);
    window.location.href = `intent:base64,${btoa(String.fromCharCode(...bytes))}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
    return "";
  } catch (e) {
    return whyNot(e);
  }
}

export function PaperSelect() {
  const { paper } = useSettings();
  return (
    <label>
      {p.paper}
      <select value={paper} onChange={(e) => change({ paper: e.currentTarget.value as Paper })}>
        <option value="58">58 mm</option>
        <option value="80">80 mm</option>
      </select>
    </label>
  );
}

/** This tablet's printer settings. `auto` adds the switch that prints each Order as it's placed (the Staff app). */
export function PrinterSettings({ auto }: { auto?: boolean }) {
  const s = useSettings();
  const device = useConnectedPrinter();
  const [error, setError] = useState("");
  return (
    <div className="sa-print-fields">
      {auto && (
        <label className="sa-holder">
          <input type="checkbox" checked={s.auto} onChange={(e) => change({ auto: e.currentTarget.checked })} />
          <span>
            {p.auto}
            <small>{p.autoHelp}</small>
          </span>
        </label>
      )}
      <label>
        {p.method}
        <select
          value={s.method}
          onChange={(e) => {
            change({ method: e.currentTarget.value as Method });
            setError("");
          }}
        >
          {Object.entries(p.methods).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {s.method === "bluetooth" && (
        <Button variant="secondary" onClick={() => pickPrinter().then(() => setError(""), (e) => setError(whyNot(e)))}>
          {device ? p.picked(device.name || p.methods.bluetooth) : p.pick}
        </Button>
      )}
      {error && <Notice tone="danger">{error}</Notice>}
      <PaperSelect />
      <p>{p.saved}</p>
    </div>
  );
}

/** The Order slip's Print button, plus this tablet's printer settings. */
export function SlipPrint({ receipts, className, children }: { receipts: Receipts; className: string; children: ReactNode }) {
  const { method, paper } = useSettings();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    document.documentElement.dataset.paper = paper; // staff.css sizes the browser-printed slip by this
    if (method !== "browser") void logo(paper); // ready before the tap
    setError("");
  }, [method, paper]);

  async function print() {
    setError("");
    setBusy(method === "bluetooth"); // the others hand the slip over at once
    setError(await printSlip(Promise.resolve(receipts)));
    setBusy(false);
  }

  return (
    <div className="sa-print-actions">
      <button type="button" className={className} onClick={print} disabled={busy} aria-busy={busy}>
        {busy ? p.printing : children}
      </button>
      <details className="sa-print-setup">
        <summary>{p.setup}</summary>
        <PrinterSettings />
      </details>
      {error && (
        <p className="sa-print-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
