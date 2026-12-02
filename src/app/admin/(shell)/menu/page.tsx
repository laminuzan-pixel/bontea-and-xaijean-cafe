import { FormError } from "@/app/FormError";
import { backdropFor, categoryIcon } from "@/app/bontea/menuArt";
import { db } from "@/db/client";
import { requireOwner } from "@/lib/auth";
import { formatPeso } from "@/lib/money";
import { strings } from "@/lib/strings";
import { ownerMenu } from "@/modules/menu";
import { objectStorage } from "@/storage/s3";
import { MenuBrowser } from "./MenuBrowser";
import "./menu.css";

const m = strings.admin.menu;

export default async function MenuPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireOwner();
  const { error } = await searchParams;
  const { categories, drinks, groups, options, prices } = await ownerMenu(db);
  const sizes = options.filter((o) => groups.some((g) => g.kind === "size" && g.id === o.groupId));
  const sortOf = new Map(categories.map((c, i) => [c.id, i]));
  const active = drinks.filter((d) => !d.archived);

  const cards = [...drinks]
    // Category order, then name (ownerMenu sorts by name); archived ones last.
    .sort((a, b) => Number(a.archived) - Number(b.archived) || (sortOf.get(a.categoryId) ?? 0) - (sortOf.get(b.categoryId) ?? 0))
    .map((d) => {
      // Price per Size in Size order: "₱120" then " · Large ₱145", like the canvas card.
      const own = sizes.flatMap((s) => {
        const p = prices.find((x) => x.drinkId === d.id && x.sizeOptionId === s.id);
        return p ? [{ size: s.name, price: formatPeso(p.price) }] : [];
      });
      return {
        id: d.id,
        name: d.name,
        categoryId: d.categoryId,
        soldOut: d.soldOut,
        featured: d.featured,
        archived: d.archived,
        photoUrl: d.photoKey ? objectStorage.publicUrl(d.photoKey) : null,
        backdrop: backdropFor(d.name),
        icon: categoryIcon(categories.find((c) => c.id === d.categoryId)?.name ?? ""),
        price: own[0]?.price ?? m.noPrice,
        more: own.slice(1).map((x) => ` · ${x.size} ${x.price}`).join(""),
      };
    });

  return (
    <>
      <FormError code={error} />
      <MenuBrowser
        summary={m.summary(active.length, categories.length, active.filter((d) => d.soldOut).length)}
        categories={categories.map((c) => ({ id: c.id, name: c.name, section: c.section, count: active.filter((d) => d.categoryId === c.id).length }))}
        total={active.length}
        drinks={cards}
      />
    </>
  );
}
