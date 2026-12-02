// Pure: shared by Kiosk, POS and the server. The server always recomputes; client totals are never trusted.
import { UserError } from "@/lib/errors";
import type { MenuDrink } from "./menu";

/** `seniorPwd`: the Senior/PWD holder's own Drink (POS only; the law limits the discount to the holder's purchase). */
export type CartLine = { drinkId: number; sizeOptionId: number; optionIds: number[]; quantity: number; seniorPwd?: boolean };

export type PricedLine = {
  drinkId: number;
  drinkName: string;
  sizeName: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  seniorPwd: boolean;
  options: { groupName: string; optionName: string; price: number }[];
};

const MAX_QUANTITY = 99;
const MAX_LINES = 50;

/** One cart line priced from the menu; rejects anything not orderable as configured, and anything Sold out. */
export function priceLine(drinks: MenuDrink[], line: CartLine): PricedLine {
  const d = drinks.find((x) => x.id === line.drinkId);
  const size = d?.prices.find((p) => p.sizeOptionId === line.sizeOptionId);
  if (!d || !size || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > MAX_QUANTITY) {
    throw new UserError("badLine");
  }
  const chosen = new Set(line.optionIds);
  if (chosen.size !== line.optionIds.length) throw new UserError("badLine");

  const options: PricedLine["options"] = [];
  let soldOut = d.soldOut || size.soldOut;
  for (const g of d.groups) {
    if (g.kind === "size") continue;
    const picked = g.options.filter((o) => chosen.has(o.id));
    if ((g.kind === "single" && picked.length > 1) || (g.required && picked.length === 0)) throw new UserError("badLine");
    for (const o of picked) {
      chosen.delete(o.id);
      soldOut ||= o.soldOut;
      options.push({ groupName: g.name, optionName: o.name, price: o.extraPrice });
    }
  }
  if (chosen.size > 0) throw new UserError("badLine"); // an Option not switched on for this Drink
  if (soldOut) throw new UserError("soldOut");

  const unitPrice = size.price + options.reduce((sum, o) => sum + o.price, 0);
  return {
    drinkId: d.id,
    drinkName: d.name,
    sizeName: size.size,
    unitPrice,
    quantity: line.quantity,
    lineTotal: unitPrice * line.quantity,
    seniorPwd: line.seniorPwd === true,
    options,
  };
}

/**
 * The starting choices (Kiosk customize, POS one-tap): first available Size, the middle available Option of each
 * required group (50% sugar, Less ice), nothing else. Null when the Drink can't be ordered at all.
 */
export function defaultLine(d: MenuDrink): CartLine | null {
  const size = d.prices.find((p) => !p.soldOut);
  if (d.soldOut || !size) return null;
  const optionIds: number[] = [];
  for (const g of d.groups) {
    if (g.kind === "size" || !g.required) continue;
    const available = g.options.filter((o) => !o.soldOut);
    if (!available.length) return null;
    optionIds.push(available[Math.floor((available.length - 1) / 2)].id);
  }
  return { drinkId: d.id, sizeOptionId: size.sizeOptionId, optionIds, quantity: 1 };
}

/**
 * Senior/PWD discount on VAT-inclusive prices. Non-VAT: 20% off. VAT-registered: remove the 12% VAT, then 20% off
 * (so the holder pays subtotal / 1.12 × 0.8 = subtotal × 5/7).
 */
export const seniorPwdDiscount = (subtotal: number, vatRegistered: boolean) =>
  vatRegistered ? subtotal - Math.round((subtotal * 5) / 7) : Math.round(subtotal / 5);

export function priceOrder(input: {
  drinks: MenuDrink[];
  lines: CartLine[];
  deliveryFee: number;
  /** Only Staff may apply Senior/PWD: when false, any `seniorPwd` ticks on lines are ignored. */
  allowSeniorPwd: boolean;
  vatRegistered: boolean;
}) {
  if (input.lines.length === 0) throw new UserError("emptyCart");
  if (input.lines.length > MAX_LINES) throw new UserError("badLine");
  const lines = input.lines.map((l) => ({ ...priceLine(input.drinks, l), ...(input.allowSeniorPwd ? {} : { seniorPwd: false }) }));
  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const holdersDrinks = lines.reduce((sum, l) => sum + (l.seniorPwd ? l.lineTotal : 0), 0);
  const discount = seniorPwdDiscount(holdersDrinks, input.vatRegistered);
  return { lines, subtotal, deliveryFee: input.deliveryFee, discount, total: subtotal - discount + input.deliveryFee };
}

/** priceLine, or null when the line is no longer orderable (Sold out, changed on the menu): for carts and tickets. */
export function tryPriceLine(drinks: MenuDrink[], line: CartLine): PricedLine | null {
  try {
    return priceLine(drinks, line);
  } catch {
    return null;
  }
}
