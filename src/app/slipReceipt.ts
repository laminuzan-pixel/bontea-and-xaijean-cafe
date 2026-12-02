import { formatPeso } from "@/lib/money";
import { strings } from "@/lib/strings";
import type { OrderDetails } from "@/modules/ordering";

const s = strings.staff.slip;
const k = strings.kiosk;
const b = strings.staff.board;

type Shop = { name: string; address: string; vatRegistered: boolean };

/** What the Order slip and the printer receipt both say, so the two never drift apart. */
export const slipPlaced = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" });
export const slipWho = (o: OrderDetails) =>
  [
    o.customerName,
    o.channel === "kiosk" ? b.kiosk : b.counter,
    o.fulfillment === "delivery" ? k.slipDelivery(o.deliveryZoneName ?? "") : o.channel === "kiosk" ? k.slipPickup : o.dineIn ? b.dineIn : b.takeOut,
  ]
    .filter(Boolean)
    .join(" · ");
export const slipPayment = (o: OrderDetails) =>
  [
    k.paidChip(o.paymentMethod === "cash" ? k.cash : k.qrTransfer, o.paymentStatus === "paid"),
    o.status === "cancelled" && `${b.cancelled}: ${o.cancelReason ?? ""}`,
    o.refundStatus && (o.refundStatus === "due" ? b.refundDue : b.refundSent),
  ]
    .filter(Boolean)
    .join(" · ");

/** The printer's default code page has no ₱, ×, · or accents: fold to plain ASCII. */
export function toAscii(text: string) {
  return text
    .replace(/₱/g, "P")
    .replace(/×/g, "x")
    .replace(/[·•−–—]/g, "-")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, "...")
    .replace(/⁠/g, "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\x20-\x7e]/g, "?");
}

/** Word-wraps to `width` columns; a word longer than a line is cut. */
export function wrap(text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (let word of text.split(/\s+/).filter(Boolean)) {
    if (line && line.length + 1 + word.length > width) {
      lines.push(line);
      line = "";
    }
    while (word.length > width) {
      lines.push(word.slice(0, width));
      word = word.slice(width);
    }
    line = line ? `${line} ${word}` : word;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

const ESC = 0x1b;
const GS = 0x1d;
const INIT = [ESC, 0x40];
const LEFT = [ESC, 0x61, 0];
const CENTER = [ESC, 0x61, 1];
const BOLD = [ESC, 0x45, 1];
const PLAIN = [ESC, 0x45, 0, GS, 0x21, 0];
const BIG = [ESC, 0x45, 1, GS, 0x21, 0x11]; // double width and height

/** Characters per line in the printer's default font (Font A). */
export const PAPER_COLUMNS = { "58": 32, "80": 48 } as const;
export type Paper = keyof typeof PAPER_COLUMNS;

/** The Order slip as ESC/POS bytes for a thermal printer, `columns` wide (no logo). */
export function slipReceipt(o: OrderDetails, shop: Shop, columns: number): Uint8Array {
  const out: number[] = [...INIT];
  const text = (lines: string[]) => lines.forEach((l) => out.push(...Array.from(toAscii(l), (c) => c.charCodeAt(0)), 0x0a));
  const style = (...codes: number[][]) => codes.forEach((c) => out.push(...c));
  const para = (t: string, width = columns) => wrap(toAscii(t), width);
  /** `left` wrapped, with `right` flush right on its first line. */
  const row = (left: string, right: string) => {
    const r = toAscii(right);
    const lines = para(left, columns - r.length - 1);
    lines[0] = lines[0].padEnd(columns - r.length) + r;
    return lines;
  };
  const rule = ["-".repeat(columns)];

  style(CENTER, BOLD);
  text(para(shop.name));
  style(PLAIN);
  if (shop.address) text(para(shop.address));
  text([shop.vatRegistered ? s.vatNote : s.nonVatNote]);
  style(BIG);
  text([strings.orderNumber(o.orderNumber)]);
  style(PLAIN);
  text(para(`${s.placed} ${slipPlaced.format(o.placedAt)}`));
  style(LEFT);
  text(para(slipWho(o)));
  text(rule);
  for (const l of o.lines) {
    text(row(`${l.quantity}x ${l.drinkName}`, formatPeso(l.lineTotal)));
    const opts = [l.sizeName, ...l.options.map((x) => (x.price ? `${x.optionName} +${formatPeso(x.price)}` : x.optionName))].join(" · ");
    text(para(opts, columns - 3).map((x) => `   ${x}`));
    if (l.seniorPwd) text([`   ${s.holdersDrink}`]);
  }
  text(rule);
  text(row(k.subtotal, formatPeso(o.subtotal)));
  if (o.deliveryFee > 0) text(row(k.deliveryFee, formatPeso(o.deliveryFee)));
  if (o.discount > 0) text(row(k.discount, `-${formatPeso(o.discount)}`));
  style(BOLD);
  text(row(k.total, formatPeso(o.total)));
  style(PLAIN);
  if (o.seniorPwdName) text(para(s.seniorPwd(o.seniorPwdName, o.seniorPwdId ?? "")));
  text(para(slipPayment(o)));
  style(CENTER);
  text(["", ...para(s.notReceipt)]);
  out.push(ESC, 0x64, 4); // feed past the tear bar
  return Uint8Array.from(out);
}

/** Both paper sizes' receipts as base64, for the slip's Print button to send. */
export function slipReceipts(o: OrderDetails, shop: Shop): Record<Paper, string> {
  const b64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
  return { "58": b64(slipReceipt(o, shop, PAPER_COLUMNS["58"])), "80": b64(slipReceipt(o, shop, PAPER_COLUMNS["80"])) };
}
