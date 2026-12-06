"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { requireOwner } from "@/lib/auth";
import { ownerEdit as edit } from "./edit";
import { parsePeso } from "@/lib/money";
import { menuChanged } from "@/lib/shop";
import * as menu from "@/modules/menu";
import { objectStorage } from "@/storage/s3";

const text = (form: FormData, key: string) => String(form.get(key) ?? "");
const num = (form: FormData, key: string) => Number(form.get(key));

// Categories
export async function createCategoryAction(form: FormData) {
  await edit("/admin/menu", () => menu.createCategory(db, text(form, "name")));
}
export async function renameCategoryAction(id: number, form: FormData) {
  await edit("/admin/menu", () => menu.renameCategory(db, id, text(form, "name")));
}
export async function moveCategoryAction(id: number, delta: -1 | 1) {
  await edit("/admin/menu", () => menu.moveCategory(db, id, delta));
}
/** The Edit categories dialog: repeated "id" (blank for a new one), "name" and "section" fields, in the new order. */
export async function saveCategoriesAction(form: FormData) {
  const names = form.getAll("name").map(String);
  const sections = form.getAll("section").map(String) as menu.Section[]; // checked in saveCategories
  const rows = form.getAll("id").map((id, i) => ({ id: id === "" ? null : Number(id), name: names[i] ?? "", section: sections[i] }));
  await edit("/admin/menu", () => menu.saveCategories(db, rows));
}
/** A category's Defaults page: ticked "groupId"s and repeated "sizeName" fields. */
export async function saveCategoryDefaultsAction(id: number, form: FormData) {
  await edit(`/admin/menu/categories/${id}`, () =>
    menu.saveCategoryDefaults(db, id, { groupIds: form.getAll("groupId").map(Number), sizeNames: form.getAll("sizeName").map(String) }),
  );
}
export async function applyCategoryDefaultsAction(id: number) {
  await edit(`/admin/menu/categories/${id}`, () => menu.applyCategoryDefaults(db, id));
}

// Drinks
export async function createDrinkAction(form: FormData) {
  await edit(
    "/admin/menu",
    () => menu.createDrink(db, { categoryId: num(form, "categoryId"), name: text(form, "name"), description: text(form, "description") }),
    (id) => `/admin/menu/${id}`,
  );
}
export async function updateDrinkAction(id: number, form: FormData) {
  await edit(`/admin/menu/${id}`, () =>
    menu.updateDrink(db, id, { categoryId: num(form, "categoryId"), name: text(form, "name"), description: text(form, "description") }),
  );
}
/**
 * The Edit Drink page's Save bar: details, Sizes and Option groups together. Sizes come as "size-<key>" (name) and
 * "price-<key>" pairs, key a Size's id or "new-<n>" for an added one; a blank price means "not sold in this Size".
 */
export async function saveDrinkAction(id: number, form: FormData) {
  const sizes = [...form.keys()].flatMap((key) => {
    if (!key.startsWith("size-")) return [];
    const k = key.slice(5);
    return [{ id: k.startsWith("new-") ? null : Number(k), name: text(form, key), price: parsePeso(text(form, `price-${k}`)) }];
  });
  await edit(`/admin/menu/${id}`, () =>
    menu.saveDrink(db, id, {
      categoryId: num(form, "categoryId"),
      name: text(form, "name"),
      description: text(form, "description"),
      sizes,
      groupIds: form.getAll("groupId").map(Number),
    }),
  );
}
export async function setDrinkOptionGroupsAction(id: number, form: FormData) {
  await edit(`/admin/menu/${id}`, () => menu.setDrinkOptionGroups(db, id, form.getAll("groupId").map(Number)));
}
export async function setDrinkSoldOutAction(id: number, soldOut: boolean) {
  await edit(`/admin/menu/${id}`, () => menu.setDrinkSoldOut(db, id, soldOut));
}
export async function setDrinkFeaturedAction(id: number, featured: boolean) {
  await edit(`/admin/menu/${id}`, () => menu.setDrinkFeatured(db, id, featured));
}
// The Menu list's switch and star: the same edits, but back to the list.
export async function setMenuDrinkSoldOutAction(id: number, soldOut: boolean) {
  await edit("/admin/menu", () => menu.setDrinkSoldOut(db, id, soldOut));
}
export async function setMenuDrinkFeaturedAction(id: number, featured: boolean) {
  await edit("/admin/menu", () => menu.setDrinkFeatured(db, id, featured));
}
export async function archiveDrinkAction(id: number) {
  await edit(`/admin/menu/${id}`, () => menu.archiveDrink(db, id), () => "/admin/menu");
}
export async function drinkPhotoUploadAction(id: number, contentType: string) {
  await requireOwner();
  return menu.drinkPhotoUpload(objectStorage, id, contentType);
}
// Called from a client component, so it doesn't redirect; a UserError rejects and the component shows it.
export async function saveDrinkPhotoAction(id: number, key: string) {
  await requireOwner();
  await menu.setDrinkPhoto(db, objectStorage, id, key);
  menuChanged();
  revalidatePath("/admin", "layout");
}

// Option groups and Options
export async function createOptionGroupAction(form: FormData) {
  const kind = text(form, "kind");
  await edit("/admin/menu/options", () =>
    menu.createOptionGroup(db, {
      name: text(form, "name"),
      kind: kind === "multi" ? kind : "single", // Sizes are set per Drink on its Edit page, not here
      required: form.get("required") === "on",
    }),
  );
}
export async function addOptionAction(groupId: number, form: FormData) {
  await edit("/admin/menu/options", () =>
    menu.addOption(db, groupId, { name: text(form, "name"), extraPrice: parsePeso(text(form, "extraPrice")) ?? 0 }),
  );
}
export async function updateOptionAction(id: number, form: FormData) {
  await edit("/admin/menu/options", () =>
    menu.updateOption(db, id, { name: text(form, "name"), extraPrice: parsePeso(text(form, "extraPrice")) ?? 0 }),
  );
}
/** The Option groups page's Save bar: inputs "name-<optionId>" and, outside Size groups, "price-<optionId>". */
export async function saveOptionsAction(form: FormData) {
  const rows = [...form.keys()]
    .filter((key) => key.startsWith("name-"))
    .map((key) => {
      const id = Number(key.slice(5));
      return { id, name: text(form, key), extraPrice: parsePeso(text(form, `price-${id}`)) ?? 0 };
    });
  await edit("/admin/menu/options", () => menu.updateOptions(db, rows));
}
export async function setOptionSoldOutAction(id: number, soldOut: boolean) {
  await edit("/admin/menu/options", () => menu.setOptionSoldOut(db, id, soldOut));
}
export async function setOptionGroupActiveAction(id: number, active: boolean) {
  await edit("/admin/menu/options", () => menu.setOptionGroupActive(db, id, active));
}
