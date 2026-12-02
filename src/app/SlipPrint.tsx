"use client";
import { type ReactNode, useEffect, useState } from "react";
import { strings } from "@/lib/strings";
import type { Paper } from "./slipReceipt";

const p = strings.staff.slip.printer;
type Method = keyof typeof p.methods;
type Settings = { method: Method; paper: Paper };
const KEY = "printer";
const DEFAULTS: Settings = { method: "browser", paper: "80" };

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
type Device = { gatt?: { connect(): Promise<Server> } };
type Bluetooth = { requestDevice(o: { filters: { services: (number | string)[] }[]; optionalServices: (number | string)[] }): Promise<Device> };

let printer: Device | null = null; // kept until the page reloads, so the picker shows once per page

function load(): Settings {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>;
    return { method: v.method && v.method in p.methods ? v.method : DEFAULTS.method, paper: v.paper === "58" ? "58" : DEFAULTS.paper };
  } catch {
    return DEFAULTS;
  }
}

async function bluetoothPrint(bytes: Uint8Array) {
  const bt = (navigator as Navigator & { bluetooth?: Bluetooth }).bluetooth;
  if (!bt) throw new Error(p.btUnsupported);
  printer ??= await bt.requestDevice({ filters: SERVICES.map((s) => ({ services: [s] })), optionalServices: SERVICES });
  try {
    const server = await printer.gatt!.connect();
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
  } catch (e) {
    printer = null; // pick again next time
    throw e;
  }
}

/**
 * The Order slip's Print button, plus this tablet's printer settings (localStorage): Browser print (window.print),
 * a Bluetooth printer (Web Bluetooth, Chrome on Android) or the RawBT app; 58 or 80mm paper.
 * `receipts` are the slip as ESC/POS bytes (base64) per paper size, from slipReceipts().
 */
export function SlipPrint({ receipts, className, children }: { receipts: Record<Paper, string>; className: string; children: ReactNode }) {
  const [settings, setSettings] = useState(DEFAULTS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => setSettings(load()), []);
  useEffect(() => {
    document.documentElement.dataset.paper = settings.paper; // staff.css sizes the browser-printed slip by this
  }, [settings.paper]);

  function change(next: Partial<Settings>) {
    const v = { ...settings, ...next };
    setSettings(v);
    setError("");
    try {
      localStorage.setItem(KEY, JSON.stringify(v));
    } catch {
      // blocked storage: the choice lasts until the page reloads
    }
  }

  async function print() {
    setError("");
    const b64 = receipts[settings.paper];
    if (settings.method === "browser") return window.print();
    if (settings.method === "rawbt") {
      window.location.href = `intent:base64,${b64}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
      return;
    }
    setBusy(true);
    try {
      await bluetoothPrint(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));
    } catch (e) {
      const message = e instanceof Error ? e.message : "";
      if (/cancel/i.test(message)) return; // staff closed the printer picker
      setError(message === p.btUnsupported || message === p.btNoWrite ? message : p.btFailed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="sa-print-actions">
      <button type="button" className={className} onClick={print} disabled={busy} aria-busy={busy}>
        {busy ? p.printing : children}
      </button>
      <details className="sa-print-setup">
        <summary>{p.setup}</summary>
        <div>
          <label>
            {p.method}
            <select value={settings.method} onChange={(e) => change({ method: e.currentTarget.value as Method })}>
              {Object.entries(p.methods).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            {p.paper}
            <select value={settings.paper} onChange={(e) => change({ paper: e.currentTarget.value as Paper })}>
              <option value="58">58 mm</option>
              <option value="80">80 mm</option>
            </select>
          </label>
          <p>{p.saved}</p>
        </div>
      </details>
      {error && (
        <p className="sa-print-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
