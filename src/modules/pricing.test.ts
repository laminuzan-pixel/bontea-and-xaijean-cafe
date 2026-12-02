import { expect, it } from "vitest";
import type { MenuDrink } from "./menu";
import { defaultLine, priceLine, seniorPwdDiscount } from "./pricing";

// The rest of Pricing is covered through the Ordering seam tests.
it.each([
  // subtotal, VAT-registered, discount, what the holder pays
  [11200, false, 2240, 8960], // ₱112: 20% off
  [11200, true, 3200, 8000], // ₱112: VAT removed → ₱100, then 20% off → ₱80
  [12000, false, 2400, 9600],
  [12000, true, 3429, 8571], // ₱120 / 1.12 × 0.8 = ₱85.714… → ₱85.71
  [12345, false, 2469, 9876],
  [12345, true, 3527, 8818],
  [0, true, 0, 0],
])("Senior/PWD on %i centavos, VAT-registered %s → discount %i", (subtotal, vat, discount, pays) => {
  expect(seniorPwdDiscount(subtotal, vat)).toBe(discount);
  expect(subtotal - discount).toBe(pays);
});

const opt = (id: number, name: string, soldOut = false) => ({ id, name, extraPrice: 0, soldOut });
const drink = (over: Partial<MenuDrink> = {}): MenuDrink => ({
  id: 1,
  categoryId: 1,
  name: "Milk tea",
  description: "",
  photoKey: null,
  featured: false,
  soldOut: false,
  fromPrice: 12000,
  prices: [
    { sizeOptionId: 1, size: "Regular", price: 12000, soldOut: true },
    { sizeOptionId: 2, size: "Large", price: 14500, soldOut: false },
  ],
  groups: [
    { id: 1, name: "Size", kind: "size", required: true, options: [opt(1, "Regular", true), opt(2, "Large")] },
    { id: 2, name: "Sugar level", kind: "single", required: true, options: ["0%", "25%", "50%", "75%", "100%"].map((n, i) => opt(10 + i, n)) },
    { id: 3, name: "Ice level", kind: "single", required: true, options: [opt(20, "No ice", true), opt(21, "Less ice"), opt(22, "Regular ice")] },
    { id: 4, name: "Add-ons", kind: "multi", required: false, options: [opt(30, "Pearls")] },
  ],
  ...over,
});

it("starts a Drink on its first available Size and the middle available choice of each required group", () => {
  const line = defaultLine(drink())!;
  expect(line).toEqual({ drinkId: 1, sizeOptionId: 2, optionIds: [12, 21], quantity: 1 });
  expect(priceLine([drink()], line)).toMatchObject({ sizeName: "Large", unitPrice: 14500 });
  expect(defaultLine(drink({ soldOut: true }))).toBeNull();
});
