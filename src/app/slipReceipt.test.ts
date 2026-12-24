import { describe, expect, it } from "vitest";
import type { OrderDetails } from "@/modules/ordering";
import { escposImage, slipReceipt, slipReceipts, toAscii, wrap } from "./slipReceipt";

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

  it("tells the Kiosk tablet's Customer to pay at the counter, then how they paid", () => {
    const text = (o: object) => printed(slipReceipt({ ...order, channel: "kiosk_tablet", ...o } as OrderDetails, shop, 48));
    expect(text({ paymentStatus: "unpaid" })).toEqual(expect.arrayContaining(["Ana - Kiosk tablet - Dine-in", "Pay at the counter - Unpaid"]));
    expect(text({ paymentMethod: "qr_transfer" })).toContain("QR transfer - Paid");
  });

  it("turns an image into banded GS v 0 raster commands", () => {
    // 16×70: left half black, right half white → every row is 0xFF 0x00; 70 rows → bands of 64 + 6
    const grey = Array.from({ length: 16 * 70 }, (_, i) => (i % 16 < 8 ? 0 : 255));
    const bytes = escposImage(grey, 16, 70);
    const band = (rows: number) => [0x1d, 0x76, 0x30, 0, 2, 0, rows, 0, ...Array.from({ length: rows }, () => [0xff, 0x00]).flat()];
    expect(Array.from(bytes)).toEqual([0x1b, 0x61, 1, ...band(64), ...band(6)]);
  });

  it("dithers grey into a mix of dots", () => {
    const bytes = escposImage(new Array(8 * 8).fill(128), 8, 8).slice(3 + 8);
    const dots = Array.from(bytes, (b) => b.toString(2).split("1").length - 1).reduce((a, n) => a + n, 0);
    expect(dots).toBeGreaterThan(16);
    expect(dots).toBeLessThan(48);
  });

  it("encodes both paper sizes as base64", () => {
    const r = slipReceipts(order, shop);
    expect(Buffer.from(r["58"], "base64")).toEqual(Buffer.from(slipReceipt(order, shop, 32)));
    expect(Buffer.from(r["80"], "base64")).toEqual(Buffer.from(slipReceipt(order, shop, 48)));
  });
});
