import { and, asc, desc, eq, gte, inArray, ne, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { category, drink, drinkOptionGroup, drinkSizePrice, option, optionGroup, order, orderLine } from "@/db/schema";
import { centavos, required, UserError } from "@/lib/errors";
import { randomToken } from "@/lib/hash";
import { IMAGE_TYPES, type Storage } from "@/storage";

const BESTSELLER_COUNT = 4;
const BESTSELLER_WINDOW_MS = 7 * 24 * 60 * 60_000;

// ── Categories ────────────────────────────────────────────────────────

export type Section = (typeof category.$inferSelect)["section"];
export const SECTIONS: Section[] = ["drinks", "food"];

export async function createCategory(db: Db, name: string): Promise<number> {
  const [row] = await db
    .insert(category)
    .values({ name: required(name), sort: sql`(select coalesce(max(${category.sort}), -1) + 1 from ${category})` })
    .returning({ id: category.id });
  return row.id;
}

export async function renameCategory(db: Db, id: number, name: string) {
  await db.update(category).set({ name: required(name) }).where(eq(category.id, id));
}

/** Move a category one place up (-1) or down (+1). */
export async function moveCategory(db: Db, id: number, delta: -1 | 1) {
  await db.transaction(async (tx) => {
    const ids = (await tx.select({ id: category.id }).from(category).orderBy(asc(category.sort), asc(category.id))).map((r) => r.id);
    const from = ids.indexOf(id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to], ids[from]];
    for (const [sort, cid] of ids.entries()) await tx.update(category).set({ sort }).where(eq(category.id, cid));
  });
}

/**
 * The Edit categories dialog's Save: renames, reorders and adds (id null) in one go. Categories left out keep their names
 * and go after the listed ones, so a category added meanwhile isn't lost.
 */
export async function saveCategories(db: Db, rows: { id: number | null; name: string; section?: Section }[]) {
  const names = rows.map((r) => required(r.name));
  if (rows.some((r) => r.section && !SECTIONS.includes(r.section))) throw new UserError("badSection");
  await db.transaction(async (tx) => {
    const ids = (await tx.select({ id: category.id }).from(category).orderBy(asc(category.sort), asc(category.id))).map((r) => r.id);
    const listed = new Set(rows.map((r) => r.id));
    const all = [
      ...rows.map((r, i) => ({ id: r.id, name: names[i], section: r.section })),
      ...ids.filter((id) => !listed.has(id)).map((id) => ({ id, name: null, section: undefined })),
    ];
    for (const [sort, r] of all.entries()) {
      if (r.id === null) await tx.insert(category).values({ name: r.name!, section: r.section, sort });
      else await tx.update(category).set(r.name === null ? { sort } : { name: r.name, section: r.section, sort }).where(eq(category.id, r.id));
    }
  });
}

// ── Drinks ────────────────────────────────────────────────────────────

type DrinkDetails = { categoryId: number; name: string; description: string };

export async function createDrink(db: Db, d: DrinkDetails): Promise<number> {
  const [row] = await db
    .insert(drink)
    .values({ categoryId: d.categoryId, name: required(d.name), description: d.description.trim() })
    .returning({ id: drink.id });
  return row.id;
}

export async function updateDrink(db: Db, id: number, d: DrinkDetails) {
  await db
    .update(drink)
    .set({ categoryId: d.categoryId, name: required(d.name), description: d.description.trim() })
    .where(eq(drink.id, id));
}

/** Drinks are never deleted: past Orders and reports keep pointing at them. */
export async function archiveDrink(db: Db, id: number) {
  await db.update(drink).set({ archived: true }).where(eq(drink.id, id));
}

export async function setDrinkSoldOut(db: Db, id: number, soldOut: boolean) {
  await db.update(drink).set({ soldOut }).where(eq(drink.id, id));
}

export async function setDrinkFeatured(db: Db, id: number, featured: boolean) {
  await db.update(drink).set({ featured }).where(eq(drink.id, id));
}

/** Replaces the Drink's price per Size. New prices apply to new Orders only (Orders snapshot prices). */
export async function setDrinkPrices(db: Db, drinkId: number, prices: { sizeOptionId: number; price: number }[]) {
  prices.forEach((p) => centavos(p.price));
  await db.transaction(async (tx) => {
    const ids = prices.map((p) => p.sizeOptionId);
    if (ids.length) {
      const sizes = await tx
        .select({ id: option.id })
        .from(option)
        .innerJoin(optionGroup, eq(optionGroup.id, option.groupId))
        .where(and(inArray(option.id, ids), eq(optionGroup.kind, "size")));
      if (sizes.length !== new Set(ids).size) throw new UserError("priceNotSize");
    }
    await tx.delete(drinkSizePrice).where(eq(drinkSizePrice.drinkId, drinkId));
    if (prices.length) await tx.insert(drinkSizePrice).values(prices.map((p) => ({ drinkId, ...p })));
  });
}

/** Switches exactly these Option groups on for the Drink. */
export async function setDrinkOptionGroups(db: Db, drinkId: number, groupIds: number[]) {
  await db.transaction(async (tx) => {
    await tx.delete(drinkOptionGroup).where(eq(drinkOptionGroup.drinkId, drinkId));
    if (groupIds.length) await tx.insert(drinkOptionGroup).values(groupIds.map((groupId) => ({ drinkId, groupId })));
  });
}

/** The Edit Drink page's one Save: details, price per Size and Option groups, all or nothing. */
export async function saveDrink(
  db: Db,
  id: number,
  d: DrinkDetails & { prices: { sizeOptionId: number; price: number }[]; groupIds: number[]; sizeNames?: { id: number; name: string }[] },
) {
  await db.transaction(async (tx) => {
    await updateDrink(tx, id, d);
    // Size names are shared: renaming one here renames it on every Drink.
    for (const s of d.sizeNames ?? []) {
      const [row] = await tx
        .update(option)
        .set({ name: required(s.name) })
        .where(and(eq(option.id, s.id), inArray(option.groupId, tx.select({ id: optionGroup.id }).from(optionGroup).where(eq(optionGroup.kind, "size")))))
        .returning({ id: option.id });
      if (!row) throw new UserError("priceNotSize");
    }
    await setDrinkPrices(tx, id, d.prices);
    await setDrinkOptionGroups(tx, id, d.groupIds);
  });
}

/** Presigned upload for a Drink photo in the public area. */
export async function drinkPhotoUpload(storage: Storage, drinkId: number, contentType: string) {
  const ext = IMAGE_TYPES[contentType];
  if (!ext) throw new UserError("photoType");
  const key = `drinks/${drinkId}/${randomToken(9)}.${ext}`;
  return { key, url: await storage.presignUpload("public", key, contentType) };
}

/** Points the Drink at its uploaded photo and deletes the one it replaces. */
export async function setDrinkPhoto(db: Db, storage: Storage, drinkId: number, key: string) {
  if (!key.startsWith(`drinks/${drinkId}/`) || key.includes("..")) throw new UserError("photoNotOwned");
  const [old] = await db.select({ key: drink.photoKey }).from(drink).where(eq(drink.id, drinkId));
  await db.update(drink).set({ photoKey: key }).where(eq(drink.id, drinkId));
  if (old?.key && old.key !== key) {
    // The new photo is already saved; a failed cleanup only leaves an unused object behind.
    await storage.delete("public", old.key).catch((e) => console.error("Drink photo cleanup failed", old.key, e));
  }
}

// ── Option groups and Options ─────────────────────────────────────────

export async function createOptionGroup(
  db: Db,
  g: { name: string; kind: "size" | "single" | "multi"; required: boolean },
): Promise<number> {
  const [row] = await db
    .insert(optionGroup)
    .values({ ...g, name: required(g.name), sort: sql`(select coalesce(max(${optionGroup.sort}), -1) + 1 from ${optionGroup})` })
    .returning({ id: optionGroup.id });
  return row.id;
}

export async function addOption(db: Db, groupId: number, o: { name: string; extraPrice?: number }): Promise<number> {
  const [row] = await db
    .insert(option)
    .values({
      groupId,
      name: required(o.name),
      extraPrice: centavos(o.extraPrice ?? 0),
      sort: sql`(select coalesce(max(${option.sort}), -1) + 1 from ${option} where ${option.groupId} = ${groupId})`,
    })
    .returning({ id: option.id });
  return row.id;
}

export async function updateOption(db: Db, id: number, o: { name: string; extraPrice: number }) {
  await db.update(option).set({ name: required(o.name), extraPrice: centavos(o.extraPrice) }).where(eq(option.id, id));
}

/** The Option groups page's one Save: every Option's name and extra price, all or nothing. */
export async function updateOptions(db: Db, rows: { id: number; name: string; extraPrice: number }[]) {
  await db.transaction(async (tx) => {
    for (const r of rows) await updateOption(tx, r.id, r);
  });
}

export async function setOptionSoldOut(db: Db, id: number, soldOut: boolean) {
  await db.update(option).set({ soldOut }).where(eq(option.id, id));
}

/** Size groups can't be turned off: their Options are what Drinks are priced by. */
export async function setOptionGroupActive(db: Db, id: number, active: boolean) {
  await db.update(optionGroup).set({ active }).where(and(eq(optionGroup.id, id), ne(optionGroup.kind, "size")));
}

// ── Reads ─────────────────────────────────────────────────────────────

/** Everything the Admin menu screens edit, archived Drinks included. */
export async function ownerMenu(db: Db) {
  const [categories, drinks, groups, options, prices, drinkGroups] = await Promise.all([
    db.select().from(category).orderBy(asc(category.sort), asc(category.id)),
    db.select().from(drink).orderBy(asc(drink.name)),
    db.select().from(optionGroup).orderBy(asc(optionGroup.sort), asc(optionGroup.id)),
    db.select().from(option).orderBy(asc(option.sort), asc(option.id)),
    db.select().from(drinkSizePrice),
    db.select().from(drinkOptionGroup),
  ]);
  return { categories, drinks, groups, options, prices, drinkGroups };
}

export type MenuDrink = Awaited<ReturnType<typeof readMenu>>["categories"][number]["drinks"][number];

/** The orderable menu for Kiosk and POS: no archived or unpriced Drinks or turned-off groups; Sold out is flagged, not hidden. */
export async function readMenu(db: Db) {
  const m = await ownerMenu(db);
  const optionsOf = (groupId: number) =>
    m.options
      .filter((o) => o.groupId === groupId)
      .map((o) => ({ id: o.id, name: o.name, extraPrice: o.extraPrice, soldOut: o.soldOut }));
  const groupsOn = (drinkId: number) =>
    m.groups
      .filter((g) => g.active && m.drinkGroups.some((dg) => dg.drinkId === drinkId && dg.groupId === g.id))
      .map((g) => ({ id: g.id, name: g.name, kind: g.kind, required: g.required, options: optionsOf(g.id) }));
  const pricesOf = (drinkId: number) =>
    m.options.flatMap((o) => {
      const p = m.prices.find((x) => x.drinkId === drinkId && x.sizeOptionId === o.id);
      return p ? [{ sizeOptionId: o.id, size: o.name, price: p.price, soldOut: o.soldOut }] : [];
    });

  const drinks = m.drinks
    .filter((d) => !d.archived)
    .map((d) => {
      const prices = pricesOf(d.id);
      return {
        id: d.id,
        categoryId: d.categoryId,
        name: d.name,
        description: d.description,
        photoKey: d.photoKey,
        featured: d.featured,
        soldOut: d.soldOut,
        prices,
        fromPrice: Math.min(...prices.map((p) => p.price)),
        groups: groupsOn(d.id),
      };
    })
    .filter((d) => d.prices.length > 0);

  return {
    categories: m.categories
      .slice()
      .sort((a, b) => SECTIONS.indexOf(a.section) - SECTIONS.indexOf(b.section)) // Drinks first, then Food; sort kept within each
      .map((c) => ({ id: c.id, name: c.name, section: c.section, drinks: drinks.filter((d) => d.categoryId === c.id) }))
      .filter((c) => c.drinks.length > 0),
  };
}

/** Bestsellers: top 4 non-archived Drinks by cups over the last 7 days, then Featured ones. Returns Drink ids. */
export async function bestsellers(db: Db, now: Date): Promise<number[]> {
  const cups = sql<number>`sum(${orderLine.quantity})`;
  const [top, featured] = await Promise.all([
    db
      .select({ id: drink.id })
      .from(orderLine)
      .innerJoin(order, eq(order.id, orderLine.orderId))
      .innerJoin(drink, eq(drink.id, orderLine.drinkId))
      .where(
        and(
          gte(order.placedAt, new Date(now.getTime() - BESTSELLER_WINDOW_MS)),
          ne(order.status, "cancelled"),
          eq(drink.archived, false),
        ),
      )
      .groupBy(drink.id)
      .orderBy(desc(cups), asc(drink.id))
      .limit(BESTSELLER_COUNT),
    db
      .select({ id: drink.id })
      .from(drink)
      .where(and(eq(drink.featured, true), eq(drink.archived, false)))
      .orderBy(asc(drink.id)),
  ]);
  return [...new Set([...top, ...featured].map((r) => r.id))];
}
