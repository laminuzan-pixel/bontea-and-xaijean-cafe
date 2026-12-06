import type { Db } from ".";
import * as s from "./schema";
import { hashSecret } from "@/lib/hash";

const peso = (n: number) => n * 100;

/** Development seed: one Branch, the dev Owner, a sample menu, three Delivery Areas, Opening hours. */
export async function seed(db: Db, ownerSeed: { email: string; password: string }) {
  const existing = await db.select({ id: s.branch.id }).from(s.branch).limit(1);
  if (existing.length) return false; // already seeded

  await db.transaction(async (tx) => {
    const [main] = await tx
      .insert(s.branch)
      .values({ name: "BonTea & XaiJean Cafe", address: "[Branch address]" })
      .returning();
    await tx.insert(s.shopState).values({ branchId: main.id });
    await tx.insert(s.owner).values({ email: ownerSeed.email.trim().toLowerCase(), passwordHash: await hashSecret(ownerSeed.password) });

    const [milkTea, fruitTea, coffee] = await tx
      .insert(s.category)
      .values([
        { name: "Milk tea", sort: 0, defaultSizes: ["Regular", "Large"] },
        { name: "Fruit tea", sort: 1, defaultSizes: ["Regular", "Large"] },
        { name: "Coffee", sort: 2, defaultSizes: ["Regular", "Large"] },
      ])
      .returning();

    const [size, sugar, ice, addOns] = await tx
      .insert(s.optionGroup)
      .values([
        { name: "Size", kind: "size", required: true, sort: 0 },
        { name: "Sugar level", kind: "single", required: true, sort: 1 },
        { name: "Ice level", kind: "single", required: true, sort: 2 },
        { name: "Add-ons", kind: "multi", required: false, sort: 3 },
      ])
      .returning();

    const opts = (groupId: number, names: string[], extra: number[] = []) =>
      names.map((name, i) => ({ groupId, name, sort: i, extraPrice: peso(extra[i] ?? 0) }));
    await tx.insert(s.option).values([
      ...opts(sugar.id, ["0%", "25%", "50%", "75%", "100%"]),
      ...opts(ice.id, ["No ice", "Less ice", "Regular ice"]),
      ...opts(addOns.id, ["Pearls", "Cheese foam", "Nata de coco"], [15, 25, 15]),
    ]);

    await tx.insert(s.categoryOptionGroup).values([
      ...[milkTea, fruitTea].flatMap((c) => [sugar, ice, addOns].map((g) => ({ categoryId: c.id, groupId: g.id }))),
      { categoryId: coffee.id, groupId: ice.id },
    ]);

    const drinks: { categoryId: number; name: string; description: string; prices: [number, number]; featured?: boolean; groups: number[] }[] = [
      { categoryId: milkTea.id, name: "Brown Sugar Pearl Milk Tea", description: "Black tea, fresh milk and slow-cooked brown sugar pearls.", prices: [120, 145], featured: true, groups: [size.id, sugar.id, ice.id, addOns.id] },
      { categoryId: milkTea.id, name: "Wintermelon Milk Tea", description: "Caramel-sweet wintermelon with black tea and milk.", prices: [110, 135], groups: [size.id, sugar.id, ice.id, addOns.id] },
      { categoryId: milkTea.id, name: "Matcha Latte", description: "Stone-ground matcha with fresh milk.", prices: [130, 155], groups: [size.id, sugar.id, ice.id, addOns.id] },
      { categoryId: fruitTea.id, name: "Passion Fruit Green Tea", description: "Jasmine green tea shaken with passion fruit.", prices: [100, 125], groups: [size.id, sugar.id, ice.id, addOns.id] },
      { categoryId: coffee.id, name: "Iced Spanish Latte", description: "Espresso, condensed milk and fresh milk over ice.", prices: [130, 155], groups: [size.id, ice.id] },
    ];
    for (const d of drinks) {
      const [row] = await tx
        .insert(s.drink)
        .values({ categoryId: d.categoryId, name: d.name, description: d.description, featured: d.featured ?? false })
        .returning();
      // Each Drink owns its Sizes.
      const sizes = await tx.insert(s.option).values(opts(size.id, ["Regular", "Large"])).returning();
      await tx.insert(s.drinkSizePrice).values(sizes.map((o, i) => ({ drinkId: row.id, sizeOptionId: o.id, price: peso(d.prices[i]) })));
      await tx.insert(s.drinkOptionGroup).values(d.groups.map((groupId) => ({ drinkId: row.id, groupId })));
    }

    await tx.insert(s.deliveryZone).values([
      { name: "Poblacion", fee: peso(40), minimum: null },
      { name: "Kayan East", fee: peso(60), minimum: peso(300) },
      { name: "Kayan West", fee: peso(60), minimum: peso(300) },
    ]);
    await tx
      .insert(s.openingHours)
      .values([0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, opens: "10:00", closes: "21:00" })));
  });
  return true;
}
