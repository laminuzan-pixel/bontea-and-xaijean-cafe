import { and, asc, eq, inArray } from "drizzle-orm";
import type { Db } from ".";
import * as s from "./schema";

const peso = (n: number) => n * 100;

/**
 * BonTea & XaiJean Cafe's real menu, from the client's posters (item-label prices). `file` is the photo in
 * assets/products/<folder>/<file>.png. Names that repeat across series carry the series, so Staff can tell them apart.
 */
type Series = { name: string; folder: string; ice: boolean; drinks: [file: string, name: string][] };
type Pizzas = { name: string; folder: string; section: "food"; items: [file: string, name: string, prices: number[]][] };
export const MENU: ((Series & { prices: [number] | [number, number] }) | Pizzas)[] = [
  {
    name: "Regular Milktea", folder: "regular-milktea", prices: [79, 99], ice: true,
    drinks: [
      ["classic-milktea", "Classic Milktea"], ["wintermelon", "Wintermelon Milktea"], ["dark-chocolate", "Dark Chocolate"],
      ["hazelnut", "Hazelnut"], ["matcha", "Matcha"], ["taro", "Taro"], ["cookies-and-cream", "Cookies and Cream Milktea"],
      ["salted-caramel", "Salted Caramel"], ["strawberry", "Strawberry"], ["mango", "Mango"], ["bubblegum", "Bubblegum"],
      ["okinawa", "Okinawa"], ["ube-macapuno", "Ube Macapuno"], ["creamy-vanilla", "Creamy Vanilla"], ["avocado", "Avocado"],
      ["buko-pandan", "Buko Pandan"], ["melon", "Melon"], ["choca-mokses", "Choca Mokses"], ["chocolate-fudge", "Chocolate Fudge"],
    ],
  },
  {
    name: "Premium Blend Milktea", folder: "premium-blend", prices: [89, 115], ice: true,
    drinks: [
      ["cheesecake", "Cheesecake"], ["double-dutch", "Double Dutch"], ["java-chips", "Java Chips"], ["white-rabbit", "White Rabbit"],
      ["matcha-premium", "Matcha Premium"], ["tiger-brown-sugar", "Tiger Brown Sugar"], ["novokidse", "Novokidse"],
      ["red-velvet", "Red Velvet"], ["belgian-dark-chocolate", "Belgian Dark Chocolate"], ["wintermelon", "Wintermelon Premium"],
    ],
  },
  {
    name: "Premium Combinations", folder: "premium-combinations", prices: [99, 115], ice: true,
    drinks: [
      ["dark-mocha-latte", "Dark Mocha Latte"], ["coffee-chocolate", "Coffee Chocolate"], ["espresso-double-shot", "Espresso Double Shot"],
      ["coffee-cheesecake", "Coffee Cheesecake"], ["dark-choco-matcha", "Dark Choco Matcha"], ["milky-strawberry-choco", "Milky Strawberry Choco"],
      ["cookies-and-cream", "Cookies and Cream"], ["taro-choco-cake", "Taro Choco Cake"], ["okinawa-matcha", "Okinawa Matcha"],
      ["dark-choco-caramel", "Dark Choco Caramel"], ["matcha-cookies-and-cream", "Matcha Cookies and Cream"], ["coffee-jelly", "Coffee Jelly"],
    ],
  },
  {
    name: "Cheesecake Series", folder: "cheesecake-series", prices: [99, 115], ice: true,
    drinks: [
      ["salted-caramel-cheesecake", "Salted Caramel Cheesecake"], ["wintermelon-cheesecake", "Wintermelon Cheesecake"],
      ["mango-cheesecake", "Mango Cheesecake"], ["cookies-and-cream-cheesecake", "Cookies and Cream Cheesecake"],
      ["taro-cheesecake", "Taro Cheesecake"], ["ube-cheesecake", "Ube Cheesecake"], ["velvet-cheesecake", "Velvet Cheesecake"],
      ["okinawa-cheesecake", "Okinawa Cheesecake"], ["strawberry-cheesecake", "Strawberry Cheesecake"], ["vanilla-cheesecake", "Vanilla Cheesecake"],
    ],
  },
  {
    name: "Oreo Series", folder: "oreo-series", prices: [99, 115], ice: true,
    drinks: [
      ["oreo-cookies", "Oreo Cookies"], ["hersheys-oreo", "Hershey's Oreo"], ["belgian-oreo", "Belgian Oreo"], ["vanilla-oreo", "Vanilla Oreo"],
      ["oreo-matcha", "Oreo Matcha"], ["java-oreo-chips", "Java Oreo Chips"], ["oreo-chips", "Oreo Chips"], ["caramel-oreo", "Caramel Oreo"],
      ["mango-oreo", "Mango Oreo"], ["strawberry-oreo", "Strawberry Oreo"], ["taro-oreo", "Taro Oreo"],
    ],
  },
  {
    name: "Yogurt Series", folder: "yogurt-series", prices: [99, 115], ice: true,
    drinks: [
      ["lychee-yogurt", "Lychee Yogurt"], ["passion-yogurt", "Passion Yogurt"], ["honey-peach-yogurt", "Honey Peach Yogurt"],
      ["kiwi-yogurt", "Kiwi Yogurt"], ["green-apple-yogurt", "Green Apple Yogurt"], ["blueberry-yogurt", "Blueberry Yogurt"],
      ["mango-yogurt", "Mango Yogurt"], ["strawberry-yogurt", "Strawberry Yogurt"], ["lemon-yogurt", "Lemon Yogurt"],
    ],
  },
  {
    name: "Fruit Tea Series", folder: "fruit-tea", prices: [79, 99], ice: true,
    drinks: [
      ["lychee", "Lychee Fruit Tea"], ["passion", "Passion Fruit Tea"], ["kiwi", "Kiwi Fruit Tea"], ["green-apple", "Green Apple Fruit Tea"],
      ["blueberry", "Blueberry Fruit Tea"], ["mango", "Mango Fruit Tea"], ["strawberry", "Strawberry Fruit Tea"], ["lemon", "Lemon Fruit Tea"],
    ],
  },
  {
    name: "Citrus Iced Fusion", folder: "citrus-iced-fusion", prices: [79, 99], ice: true,
    drinks: [
      ["lychee", "Lychee Citrus Fusion"], ["green-apple", "Green Apple Citrus Fusion"], ["blueberry", "Blueberry Citrus Fusion"],
      ["mango", "Mango Citrus Fusion"], ["strawberry", "Strawberry Citrus Fusion"], ["kiwi", "Kiwi Citrus Fusion"],
    ],
  },
  {
    name: "Premium Iced Coffee", folder: "premium-iced-coffee", prices: [79, 99], ice: true,
    drinks: [["espresso-double-shot", "Iced Espresso Double Shot"], ["caramel-macchiato", "Caramel Macchiato"], ["cappuccino-caramel", "Cappuccino Caramel"]],
  },
  {
    name: "Hot Blends", folder: "hot-blends", prices: [70], ice: false, // 500 ml only
    drinks: [
      ["dark-mocha-latte", "Hot Dark Mocha Latte"], ["coffee-chocolate", "Hot Coffee Chocolate"], ["espresso-double-shot", "Hot Espresso Double Shot"],
      ["coffee-cheesecake", "Hot Coffee Cheesecake"], ["dark-choco-matcha", "Hot Dark Choco Matcha"],
      ["caramel-macchiato", "Hot Caramel Macchiato"], ["cappuccino", "Hot Cappuccino"],
    ],
  },
  // Bachelor's Pizza at XaiJean Cafe: prices per PIZZA_SIZES (10" whole, 10" slice, 11" whole, 11" slice).
  {
    name: "Pizza", folder: "pizza", section: "food",
    items: [
      ["ham-and-cheese", "Ham & Cheese Pizza", [165, 25, 180, 27]], ["hawaiian", "Hawaiian Pizza", [170, 25, 185, 27]],
      ["beef-and-mushroom", "Beef & Mushroom Pizza", [195, 25, 215, 30]], ["overload", "Overload Pizza", [195, 25, 215, 30]],
      ["x4-cheese", "X4 Cheese Pizza", [235, 30, 250, 35]],
    ],
  },
];

export const SIZES = ["500 ml", "700 ml"];
export const PIZZA_SIZES = ['10" Whole', '10" Slice', '11" Whole', '11" Slice'];
export const ADD_ONS = ["Tapioca Pearl", "Nata", "Crushed Oreo", "Fruit Jelly", "Coffee Jelly", "Cream Puff", "Cream Cheese", "Popping Boba"];
const ADD_ON_PRICE = 25;
// Old category name → MENU name, renamed in place so its Drinks and sales stay: the dev seed's samples, then later renames.
const RENAMED_CATEGORIES: Record<string, string> = {
  "Milk tea": "Regular Milktea", "Fruit tea": "Fruit Tea Series", Coffee: "Premium Iced Coffee", "Hot Sips": "Hot Blends",
};
// The development seed's sample Drinks, archived.
const SAMPLE_DRINKS = ["Brown Sugar Pearl Milk Tea", "Wintermelon Milk Tea", "Matcha Latte", "Passion Fruit Green Tea", "Iced Spanish Latte"];

async function group(tx: Db, name: string, kind: "size" | "single" | "multi", required: boolean, sort: number) {
  // The Drinks' Size group is the first size group, whatever the Owner renamed it to; any other group goes by name.
  const [found] = await tx
    .select()
    .from(s.optionGroup)
    .where(name === "Size" ? eq(s.optionGroup.kind, "size") : eq(s.optionGroup.name, name))
    .orderBy(asc(s.optionGroup.id))
    .limit(1);
  if (found) return found;
  const [made] = await tx.insert(s.optionGroup).values({ name, kind, required, sort }).returning();
  return made;
}

/** Makes `names` the group's first options in order (renaming what's there, adding the rest) and returns their ids. */
async function options(tx: Db, groupId: number, names: string[], extra: number) {
  const have = await tx.select().from(s.option).where(eq(s.option.groupId, groupId)).orderBy(asc(s.option.sort), asc(s.option.id));
  const ids: number[] = [];
  for (const [i, name] of names.entries()) {
    const row = have[i];
    if (row) {
      await tx.update(s.option).set({ name, extraPrice: peso(extra), sort: i }).where(eq(s.option.id, row.id));
      ids.push(row.id);
    } else {
      const [made] = await tx.insert(s.option).values({ groupId, name, extraPrice: peso(extra), sort: i }).returning();
      ids.push(made.id);
    }
  }
  return ids;
}

/**
 * Loads MENU into a shop: sizes become 500 ml / 700 ml, the add-ons the real eight at ₱25, the sample Drinks are archived.
 * Safe to run again: a Drink already in its category is left alone. Returns every MENU Drink with its id and photo key.
 */
export async function importMenu(db: Db) {
  return db.transaction(async (t) => {
    const tx = t as unknown as Db;
    const size = await group(tx, "Size", "size", true, 0);
    const sugar = await group(tx, "Sugar level", "single", true, 1);
    const ice = await group(tx, "Ice level", "single", true, 2);
    const addOns = await group(tx, "Add-ons", "multi", false, 3);
    const pizzaSize = await group(tx, "Pizza size", "size", true, 4);
    if (!(await tx.$count(s.option, eq(s.option.groupId, sugar.id)))) await options(tx, sugar.id, ["0%", "25%", "50%", "75%", "100%"], 0);
    if (!(await tx.$count(s.option, eq(s.option.groupId, ice.id)))) await options(tx, ice.id, ["No ice", "Less ice", "Regular ice"], 0);
    await options(tx, addOns.id, ADD_ONS, ADD_ON_PRICE);

    for (const [from, to] of Object.entries(RENAMED_CATEGORIES)) {
      const taken = await tx.$count(s.category, eq(s.category.name, to));
      if (!taken) await tx.update(s.category).set({ name: to }).where(eq(s.category.name, from));
    }
    await tx.update(s.drink).set({ archived: true }).where(inArray(s.drink.name, SAMPLE_DRINKS));

    const out: { id: number; folder: string; file: string; name: string; photoKey: string | null }[] = [];
    for (const [sort, c] of MENU.entries()) {
      const section = "section" in c ? c.section : "drinks";
      let [cat] = await tx.select().from(s.category).where(eq(s.category.name, c.name));
      if (cat) await tx.update(s.category).set({ sort, section }).where(eq(s.category.id, cat.id));
      else [cat] = await tx.insert(s.category).values({ name: c.name, section, sort }).returning();

      // A category first made here gets its Category defaults: the Option groups and Size names its items are given below.
      if (!(await tx.$count(s.categoryOptionGroup, eq(s.categoryOptionGroup.categoryId, cat.id))) && !cat.defaultSizes.length) {
        const groups = "items" in c ? [] : [sugar.id, ...(c.ice ? [ice.id] : []), addOns.id];
        const names = "items" in c ? PIZZA_SIZES : SIZES.slice(0, (c.prices as number[]).length);
        await tx.update(s.category).set({ defaultSizes: names }).where(eq(s.category.id, cat.id));
        if (groups.length) await tx.insert(s.categoryOptionGroup).values(groups.map((groupId) => ({ categoryId: cat.id, groupId })));
      }
      const items =
        "items" in c
          ? c.items.map(([file, name, prices]) => ({ file, name, prices, sizes: PIZZA_SIZES, sizeGroup: pizzaSize.id, groups: [pizzaSize.id] }))
          : c.drinks.map(([file, name]) => ({
              file, name, prices: c.prices as number[], sizes: SIZES, sizeGroup: size.id,
              groups: [size.id, sugar.id, ...(c.ice ? [ice.id] : []), addOns.id],
            }));
      for (const { file, name, prices, sizes, sizeGroup, groups } of items) {
        let [d] = await tx
          .select()
          .from(s.drink)
          .where(and(eq(s.drink.categoryId, cat.id), eq(s.drink.name, name), eq(s.drink.archived, false)));
        if (!d) {
          [d] = await tx.insert(s.drink).values({ categoryId: cat.id, name }).returning();
          // Each Drink owns its Sizes, so the Owner can rename or reprice them per Drink.
          const own = await tx.insert(s.option).values(prices.map((_, i) => ({ groupId: sizeGroup, name: sizes[i], sort: i }))).returning();
          await tx.insert(s.drinkSizePrice).values(own.map((o, i) => ({ drinkId: d.id, sizeOptionId: o.id, price: peso(prices[i]) })));
          await tx.insert(s.drinkOptionGroup).values(groups.map((groupId) => ({ drinkId: d.id, groupId })));
        }
        out.push({ id: d.id, folder: c.folder, file, name, photoKey: d.photoKey });
      }
    }
    return out;
  });
}
