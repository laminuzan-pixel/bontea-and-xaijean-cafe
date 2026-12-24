"use client";
// The cart and "Your orders" live on the Customer's phone (no accounts). Storage can be blocked or cleared: never rely on it.
import type { CartLine } from "@/modules/pricing";

const CART = "kiosk.cart";
const ORDERS = "kiosk.orders";
const CHECKOUT = "kiosk.checkout";
const MAX_ORDERS = 10;

export type SavedOrder = { token: string; orderNumber: number; placedAt: number };

function read<T>(key: string): T[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // private mode or full: the cart just won't survive leaving the page
  }
}

/** Checkout's step and typed details, so they survive leaving for an e-wallet app and a reload (story 11). */
export type SavedCheckout = {
  step: number;
  seen: number; // the furthest step reached: the rail opens steps up to here
  name: string;
  delivery: boolean;
  dineIn: boolean; // the Kiosk tablet asks this instead of Pickup or Delivery
  zoneId: number | null;
  address: string;
  landmark: string;
  phone: string;
  payQr: boolean;
  qrId: number | null;
  proof: { key: string; total: number; name: string } | null;
};
export const emptyCheckout: SavedCheckout = {
  step: 1, seen: 1, name: "", delivery: false, dineIn: false, zoneId: null, address: "", landmark: "", phone: "", payQr: false, qrId: null, proof: null,
};

// Per tab (sessionStorage), so a name, phone and address don't stay on a shared phone after the tab is closed.
/** null when nothing (valid) is saved. */
export function loadCheckout(): SavedCheckout | null {
  try {
    const v: unknown = JSON.parse(sessionStorage.getItem(CHECKOUT) ?? "null");
    if (!v || typeof v !== "object") return null;
    // Keep only values of the expected type, so an old or edited value can't break the screen.
    const o = v as Record<string, unknown>;
    const p = (o.proof ?? {}) as Record<string, unknown>;
    return {
      step: num(o.step) ?? 1,
      seen: num(o.seen) ?? 1,
      name: str(o.name),
      delivery: o.delivery === true,
      dineIn: o.dineIn === true,
      zoneId: num(o.zoneId),
      address: str(o.address),
      landmark: str(o.landmark),
      phone: str(o.phone),
      payQr: o.payQr === true,
      qrId: num(o.qrId),
      proof: typeof p.key === "string" && typeof p.total === "number" ? { key: p.key, total: p.total, name: str(p.name) } : null,
    };
  } catch {
    return null;
  }
}
const str = (x: unknown) => (typeof x === "string" ? x : "");
const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : null);
export function saveCheckout(c: SavedCheckout | null) {
  try {
    if (c) sessionStorage.setItem(CHECKOUT, JSON.stringify(c));
    else sessionStorage.removeItem(CHECKOUT);
  } catch {
    // blocked: the details just won't survive a reload
  }
}

export const loadCart = () => read<CartLine>(CART);
export const saveCart = (lines: CartLine[]) => write(CART, lines);
export const loadOrders = () => read<SavedOrder>(ORDERS);
export const rememberOrder = (o: SavedOrder) =>
  write(ORDERS, [o, ...loadOrders().filter((x) => x.token !== o.token)].slice(0, MAX_ORDERS));
