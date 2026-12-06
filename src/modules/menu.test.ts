import { beforeEach, describe, expect, it } from "vitest";
import { fakeClock, fakeStorage, minutes, testDb } from "../../test/harness";
import type { Db } from "@/db";
import { branch, order, orderLine } from "@/db/schema";
import * as menu from "./menu";

let db: Db;
const clock = fakeClock("2026-11-14T06:00:00Z");

beforeEach(async () => {
  db = await testDb();
});

/** Size / Sugar / Ice / Add-ons groups, as the Owner would define them once. */
async function optionGroups() {
  const size = await menu.createOptionGroup(db, { name: "Size", kind: "size", required: true });
  const regular = await menu.addOption(db, size, { name: "Regular" });
  const large = await menu.addOption(db, size, { name: "Large" });
  const sugar = await menu.createOptionGroup(db, { name: "Sugar level", kind: "single", required: true });
  await menu.addOption(db, sugar, { name: "100%" });
  await menu.addOption(db, sugar, { name: "50%" });
  const addOns = await menu.createOptionGroup(db, { name: "Add-ons", kind: "multi", required: false });
  const pearls = await menu.addOption(db, addOns, { name: "Pearls", extraPrice: 1500 });
  return { size, regular, large, sugar, addOns, pearls };
}

async function drinkIn(categoryId: number, name: string, prices: [number, number], g: Awaited<ReturnType<typeof optionGroups>>, groups = [g.size, g.sugar, g.addOns]) {
  const id = await menu.createDrink(db, { categoryId, name, description: `${name}, freshly made.` });
  await menu.setDrinkPrices(db, id, [
    { sizeOptionId: g.regular, price: prices[0] },
    { sizeOptionId: g.large, price: prices[1] },
  ]);
  await menu.setDrinkOptionGroups(db, id, groups);
  return id;
}

describe("menu for Kiosk and POS", () => {
  it("groups Drinks by category with starting price and only their own Option groups", async () => {
    const g = await optionGroups();
    const milkTea = await menu.createCategory(db, "Milk tea");
    const coffee = await menu.createCategory(db, "Coffee");
    await drinkIn(milkTea, "Wintermelon", [11000, 13500], g);
    await drinkIn(coffee, "Spanish Latte", [13000, 15500], g, [g.size]);

    const { categories } = await menu.readMenu(db);
    expect(categories.map((c) => c.name)).toEqual(["Milk tea", "Coffee"]);

    const [wintermelon] = categories[0].drinks;
    expect(wintermelon).toMatchObject({ name: "Wintermelon", fromPrice: 11000, soldOut: false });
    expect(wintermelon.prices).toEqual([
      { sizeOptionId: g.regular, size: "Regular", price: 11000, soldOut: false },
      { sizeOptionId: g.large, size: "Large", price: 13500, soldOut: false },
    ]);
    expect(wintermelon.groups.map((x) => x.name)).toEqual(["Size", "Sugar level", "Add-ons"]);
    expect(wintermelon.groups[2].options).toEqual([{ id: g.pearls, name: "Pearls", extraPrice: 1500, soldOut: false }]);

    expect(categories[1].drinks[0].groups.map((x) => x.name)).toEqual(["Size"]);
  });

  it("leaves out archived and unpriced Drinks and flags Sold out Drinks and Add-ons", async () => {
    const g = await optionGroups();
    const cat = await menu.createCategory(db, "Milk tea");
    const archived = await drinkIn(cat, "Old Drink", [10000, 12000], g);
    await menu.archiveDrink(db, archived);
    await menu.createDrink(db, { categoryId: cat, name: "No price yet", description: "" });
    const soldOut = await drinkIn(cat, "Taro", [12000, 14000], g);
    await menu.setDrinkSoldOut(db, soldOut, true);
    await menu.setOptionSoldOut(db, g.pearls, true);

    const [{ drinks }] = (await menu.readMenu(db)).categories;
    expect(drinks.map((d) => [d.name, d.soldOut])).toEqual([["Taro", true]]);
    expect(drinks[0].groups[2].options[0].soldOut).toBe(true);
  });

  it("hides a turned-off Option group from every Drink until it's back on, but never a Size group", async () => {
    const g = await optionGroups();
    const cat = await menu.createCategory(db, "Milk tea");
    await drinkIn(cat, "Taro", [12000, 14000], g);
    const groupsOf = async () => (await menu.readMenu(db)).categories[0].drinks[0].groups.map((x) => x.name);

    await menu.setOptionGroupActive(db, g.addOns, false);
    await menu.setOptionGroupActive(db, g.size, false);
    expect(await groupsOf()).toEqual(["Size", "Sugar level"]);

    await menu.setOptionGroupActive(db, g.addOns, true);
    expect(await groupsOf()).toEqual(["Size", "Sugar level", "Add-ons"]);
  });

  it("follows the Owner's category order and names", async () => {
    const a = await menu.createCategory(db, "Milk tea");
    const b = await menu.createCategory(db, "Fruit tea");
    const c = await menu.createCategory(db, "Coffee");
    await menu.moveCategory(db, c, -1);
    await menu.renameCategory(db, a, "Classic milk tea");
    await menu.moveCategory(db, a, 1);

    const names = (await menu.ownerMenu(db)).categories.map((x) => x.name);
    expect(names).toEqual(["Coffee", "Classic milk tea", "Fruit tea"]);
    void b;
  });
});

describe("Bestsellers", () => {
  it("is the top 4 Drinks by cups in the last 7 days, plus Featured", async () => {
    const g = await optionGroups();
    const cat = await menu.createCategory(db, "Milk tea");
    const ids = [];
    for (const name of ["A", "B", "C", "D", "E", "F", "G"]) ids.push(await drinkIn(cat, name, [10000, 12000], g));
    const [A, B, C, D, E, F, G] = ids;

    const [{ id: branchId }] = await db.insert(branch).values({ name: "Main" }).returning();
    let n = 0;
    const sell = async (drinkId: number, cups: number, at: Date, status: "completed" | "cancelled" = "completed") => {
      const [o] = await db
        .insert(order)
        .values({
          branchId, orderNumber: ++n, orderDate: "2026-11-14", publicToken: `t${n}`, channel: "counter",
          fulfillment: "pickup", status, paymentStatus: "paid", paymentMethod: "cash", customerName: "Walk-in", placedAt: at,
        })
        .returning();
      await db.insert(orderLine).values({ orderId: o.id, drinkId, drinkName: "x", sizeName: "Regular", quantity: cups });
    };
    const now = clock.now();
    await sell(A, 9, now);
    await sell(B, 7, now);
    await sell(C, 5, now);
    await sell(D, 3, now);
    await sell(E, 2, now);
    await sell(E, 50, new Date(now.getTime() - minutes(8 * 24 * 60))); // older than 7 days
    await sell(F, 40, now, "cancelled");
    await menu.setDrinkFeatured(db, G, true);

    expect(await menu.bestsellers(db, now)).toEqual([A, B, C, D, G]);

    await menu.archiveDrink(db, B);
    expect(await menu.bestsellers(db, now)).toEqual([A, C, D, E, G]);
  });
});

describe("Owner edits", () => {
  it("rejects blank names, negative prices and prices on non-Size Options", async () => {
    const g = await optionGroups();
    const cat = await menu.createCategory(db, "Milk tea");
    await expect(menu.createCategory(db, "  ")).rejects.toMatchObject({ code: "nameRequired" });
    await expect(menu.addOption(db, g.addOns, { name: "Nata", extraPrice: -100 })).rejects.toMatchObject({ code: "badPrice" });
    const drink = await menu.createDrink(db, { categoryId: cat, name: "Taro", description: "" });
    await expect(menu.setDrinkPrices(db, drink, [{ sizeOptionId: g.pearls, price: 100 }])).rejects.toMatchObject({ code: "priceNotSize" });
  });

  it("saves the Edit categories dialog: renames, reorders and adds, keeping unlisted ones last", async () => {
    const a = await menu.createCategory(db, "Milk tea");
    const b = await menu.createCategory(db, "Fruit tea");
    const late = await menu.createCategory(db, "Added meanwhile");
    await menu.saveCategories(db, [
      { id: b, name: "Fruit tea" },
      { id: null, name: "Coffee" },
      { id: a, name: "Classic milk tea" },
    ]);
    const names = (await menu.ownerMenu(db)).categories.map((x) => x.name);
    expect(names).toEqual(["Fruit tea", "Coffee", "Classic milk tea", "Added meanwhile"]);
    void late;

    await expect(menu.saveCategories(db, [{ id: a, name: "Renamed" }, { id: null, name: " " }])).rejects.toMatchObject({ code: "nameRequired" });
    expect((await menu.ownerMenu(db)).categories.map((x) => x.name)).toEqual(names);
  });

  it("saves a Drink's details, own Sizes and Option groups all or nothing", async () => {
    const g = await optionGroups();
    const cat = await menu.createCategory(db, "Milk tea");
    const base = { categoryId: cat, name: "Taro Slush", description: "Icy." };
    const id = await menu.createDrink(db, { categoryId: cat, name: "Taro", description: "" });
    const other = await menu.createDrink(db, { categoryId: cat, name: "Okinawa", description: "" });
    const sizesOf = async (drinkId: number) => {
      const m = await menu.ownerMenu(db);
      return m.options.flatMap((o) => m.prices.filter((p) => p.drinkId === drinkId && p.sizeOptionId === o.id).map((p) => ({ id: o.id, name: o.name, price: p.price })));
    };

    // New Sizes are this Drink's own; its size group switches on with them.
    await menu.saveDrink(db, id, { ...base, sizes: [{ id: null, name: "Regular", price: 10000 }, { id: null, name: "Large", price: 12000 }, { id: null, name: "", price: null }], groupIds: [g.sugar] });
    await menu.saveDrink(db, other, { ...base, name: "Okinawa", sizes: [{ id: null, name: "Regular", price: 9000 }], groupIds: [] });
    const [regular, large] = await sizesOf(id);
    expect([regular, large].map((x) => [x.name, x.price])).toEqual([["Regular", 10000], ["Large", 12000]]);
    let m = await menu.ownerMenu(db);
    expect(m.drinks.find((d) => d.id === id)!.name).toBe("Taro Slush");
    expect(m.drinkGroups.filter((x) => x.drinkId === id).map((x) => x.groupId).sort()).toEqual([g.size, g.sugar].sort());

    // Renaming and repricing touch this Drink only; a blank price drops the Size.
    await menu.saveDrink(db, id, { ...base, sizes: [{ id: regular.id, name: "1 liter", price: 11000 }, { id: large.id, name: "Large", price: null }], groupIds: [] });
    expect((await sizesOf(id)).map((x) => [x.name, x.price])).toEqual([["1 liter", 11000]]);
    expect((await sizesOf(other)).map((x) => [x.name, x.price])).toEqual([["Regular", 9000]]);
    expect((await menu.ownerMenu(db)).options.some((o) => o.id === large.id)).toBe(false);

    // Another Drink's Size, a non-Size Option, a blank name or a bad price rolls the whole Save back.
    const [theirs] = await sizesOf(other);
    for (const sizes of [
      [{ id: theirs.id, name: "Mine", price: 100 }],
      [{ id: g.pearls, name: "Big", price: 100 }],
      [{ id: regular.id, name: " ", price: 100 }],
      [{ id: null, name: "", price: 100 }],
      [{ id: null, name: "Huge", price: NaN }],
    ]) {
      await expect(menu.saveDrink(db, id, { ...base, name: "X", sizes, groupIds: [] })).rejects.toMatchObject({ code: expect.any(String) });
    }
    m = await menu.ownerMenu(db);
    expect(m.drinks.find((d) => d.id === id)!.name).toBe("Taro Slush");
    expect((await sizesOf(id)).map((x) => [x.name, x.price])).toEqual([["1 liter", 11000]]);
    expect((await sizesOf(other)).map((x) => x.name)).toEqual(["Regular"]);

    await expect(menu.updateOptions(db, [{ id: g.pearls, name: "", extraPrice: 0 }])).rejects.toMatchObject({ code: "nameRequired" });
  });

  it("starts new Menu items from their Category defaults and applies them to existing ones on request", async () => {
    const g = await optionGroups();
    const pizza = await menu.createCategory(db, "Pizza");
    const pizzaSize = await menu.createOptionGroup(db, { name: "Pizza size", kind: "size", required: true });
    const crust = await menu.createOptionGroup(db, { name: "Crust", kind: "single", required: true });
    const groupsOf = async (drinkId: number) => (await menu.ownerMenu(db)).drinkGroups.filter((x) => x.drinkId === drinkId).map((x) => x.groupId).sort();
    const base = { categoryId: pizza, description: "" };

    // A pizza made before any defaults, priced in Pizza size, with Add-ons on.
    const old = await menu.createDrink(db, { ...base, name: "Hawaiian" });
    await menu.setDrinkPrices(db, old, [{ sizeOptionId: await menu.addOption(db, pizzaSize, { name: '10" Whole' }), price: 17000 }]);
    await menu.setDrinkOptionGroups(db, old, [pizzaSize, g.addOns]);
    const archived = await menu.createDrink(db, { ...base, name: "Old pizza" });
    await menu.archiveDrink(db, archived);

    await expect(menu.saveCategoryDefaults(db, pizza, { groupIds: [pizzaSize], sizeNames: [] })).rejects.toMatchObject({ code: "sizeNotDefault" });
    await menu.saveCategoryDefaults(db, pizza, { groupIds: [crust], sizeNames: [' 10" Whole ', "", '10" Slice'] });
    expect((await menu.ownerMenu(db)).categories.find((c) => c.id === pizza)!.defaultSizes).toEqual(['10" Whole', '10" Slice']);

    // A new pizza starts with Crust on, and its first Sizes go in the Category's size group.
    const fresh = await menu.createDrink(db, { ...base, name: "Overload" });
    expect(await groupsOf(fresh)).toEqual([crust]);
    await menu.saveDrink(db, fresh, { ...base, name: "Overload", sizes: [{ id: null, name: '10" Whole', price: 19500 }], groupIds: [crust] });
    expect(await groupsOf(fresh)).toEqual([pizzaSize, crust].sort());

    // Apply: each non-archived pizza ends up with exactly the defaults, keeping its size group; prices untouched.
    expect(await menu.applyCategoryDefaults(db, pizza)).toBe(1); // Overload already matches
    expect(await groupsOf(old)).toEqual([pizzaSize, crust].sort());
    expect(await groupsOf(archived)).toEqual([]);
    expect((await menu.ownerMenu(db)).prices.find((p) => p.drinkId === old)!.price).toBe(17000);
    expect(await menu.applyCategoryDefaults(db, pizza)).toBe(0);
  });

  it("updates a Drink's details and replaces its photo, deleting the old one", async () => {
    const storage = fakeStorage();
    const milkTea = await menu.createCategory(db, "Milk tea");
    const fruit = await menu.createCategory(db, "Fruit tea");
    const id = await menu.createDrink(db, { categoryId: milkTea, name: "Taro", description: "" });
    await menu.updateDrink(db, id, { categoryId: fruit, name: "Taro Slush", description: "Icy taro." });

    const first = await menu.drinkPhotoUpload(storage, id, "image/jpeg");
    await menu.setDrinkPhoto(db, storage, id, first.key);
    const second = await menu.drinkPhotoUpload(storage, id, "image/webp");
    await menu.setDrinkPhoto(db, storage, id, second.key);

    const drink = (await menu.ownerMenu(db)).drinks.find((d) => d.id === id)!;
    expect(drink).toMatchObject({ name: "Taro Slush", description: "Icy taro.", categoryId: fruit, photoKey: second.key });
    expect([...storage.objects]).toEqual([`public/${second.key}`]);

    await expect(menu.drinkPhotoUpload(storage, id, "application/pdf")).rejects.toMatchObject({ code: "photoType" });
    await expect(menu.setDrinkPhoto(db, storage, id, "payment-proofs/someone.jpg")).rejects.toMatchObject({ code: "photoNotOwned" });
  });
});
