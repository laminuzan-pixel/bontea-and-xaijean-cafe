import { eq } from "drizzle-orm";
import { expect, it } from "vitest";
import { testDb } from "../../test/harness";
import { readMenu } from "@/modules/menu";
import { defaultLine, tryPriceLine } from "@/modules/pricing";
import { importMenu, MENU } from "./menuImport";
import { seed } from "./seed";
import * as s from "./schema";

it("loads the real menu over the sample one, once", async () => {
  const db = await testDb();
  await seed(db, { email: "owner@example.com", password: "pw" });
  await db.insert(s.category).values({ name: "Hot Sips", sort: 99 }); // renamed to Hot Blends, not duplicated

  const first = await importMenu(db);
  expect(first).toHaveLength(100);
  expect(MENU.map((c) => c.name)).toHaveLength(11);

  const menu = await readMenu(db);
  const drinks = menu.categories.flatMap((c) => c.drinks);
  expect(menu.categories.map((c) => c.name)).toEqual(MENU.map((c) => c.name)); // the sample categories became real ones
  expect(drinks).toHaveLength(100); // the 5 samples are archived
  expect(new Set(drinks.map((d) => d.name)).size).toBe(100);

  const priced = (name: string) => {
    const d = drinks.find((x) => x.name === name)!;
    return tryPriceLine(drinks, defaultLine(d)!)!.lineTotal;
  };
  expect(priced("Classic Milktea")).toBe(7900); // 500 ml
  expect(priced("Hot Espresso Double Shot")).toBe(7000); // one size only
  const hot = drinks.find((d) => d.name === "Hot Dark Mocha Latte")!;
  expect(hot.groups.map((g) => g.name)).not.toContain("Ice level");
  expect(hot.prices).toHaveLength(1);
  expect(await db.$count(s.category, eq(s.category.name, "Hot Sips"))).toBe(0);

  // Pizza is Food, priced in its own sizes, with no sugar, ice or add-ons
  const pizzas = menu.categories.find((c) => c.name === "Pizza")!;
  expect(pizzas.section).toBe("food");
  const overload = pizzas.drinks.find((d) => d.name === "Overload Pizza")!;
  expect(overload.prices.map((p) => [p.size, p.price])).toEqual([['10" Whole', 19500], ['10" Slice', 2500], ['11" Whole', 21500], ['11" Slice', 3000]]);
  expect(overload.groups.map((g) => g.name)).toEqual(["Pizza size"]);
  expect(priced("X4 Cheese Pizza")).toBe(23500);
  expect(drinks.find((d) => d.name === "Classic Milktea")!.prices.map((p) => p.size)).toEqual(["500 ml", "700 ml"]);

  const addOns = await db.select().from(s.option).where(eq(s.option.name, "Popping Boba"));
  expect(addOns[0].extraPrice).toBe(2500);

  const again = await importMenu(db); // nothing new the second time
  expect(again.map((d) => d.id)).toEqual(first.map((d) => d.id));
  expect(await db.$count(s.drink)).toBe(5 + 100);
});
