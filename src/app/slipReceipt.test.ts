import { describe, expect, it } from "vitest";
import type { OrderDetails } from "@/modules/ordering";
import { slipReceipt, slipReceipts, toAscii, wrap } from "./slipReceipt";

const order = {
  orderNumber: 7,
  placedAt: new Date("2026-12-02T07:00:00Z"),
  customerName: "Ana",
  channel: "counter",
  fulfillment: "pickup",
  dineIn: true,
  deliveryZoneName: null,
  lines: [{ id: 1, quantity: 2, drinkName: "Wintermelon Milk Tea With A Long Name", lineTotal: 29000, sizeName: "Large", options: [{ optionName: "Pearls", price: 1500 }], seniorPwd: false }],
  subtotal: 29000,
  deliveryFee: 0,
  discount: 0,
  total: 29000,
  seniorPwdName: null,
  seniorPwdId: null,
  paymentMethod: "cash",
  paymentStatus: "paid",
  status: "completed",
  cancelReason: null,
  refundStatus: null,
} as unknown as OrderDetails;
const shop = { name: "Bontea", address: "", vatRegistered: false };

/** The printed text: drop the commands (ESC @ is 2 bytes, every other one we send is 3). */
const printed = (bytes: Uint8Array) => Buffer.from(bytes).toString("latin1").replace(/\x1b@|[\x1b\x1d][\s\S]{2}/g, "").split("\n");

describe("slipReceipt", () => {
  it("folds to ASCII", () => expect(toAscii("₱1,250 · 2× Piña “ok”")).toBe('P1,250 - 2x Pina "ok"'));

  it("wraps to the paper width", () => {
    expect(wrap("aa bb cc", 5)).toEqual(["aa bb", "cc"]);
    expect(wrap("abcdefgh x", 3)).toEqual(["abc", "def", "gh", "x"]);
    expect(wrap("", 5)).toEqual([""]);
  });

  it.each([32, 48])("prints plain ASCII no wider than %i columns", (columns) => {
    const bytes = slipReceipt(order, shop, columns);
    expect(bytes.every((x) => x < 0x80)).toBe(true);
    const lines = printed(bytes);
    expect(lines).toContain("#007");
    expect(lines.some((l) => /^2x Wintermelon.* P290$/.test(l) && l.length === columns)).toBe(true);
    expect(lines.some((l) => /^Total +P290$/.test(l))).toBe(true);
    expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(columns);
  });

  it("encodes both paper sizes as base64", () => {
    const r = slipReceipts(order, shop);
    expect(Buffer.from(r["58"], "base64")).toEqual(Buffer.from(slipReceipt(order, shop, 32)));
    expect(Buffer.from(r["80"], "base64")).toEqual(Buffer.from(slipReceipt(order, shop, 48)));
  });
});
