import { FormError } from "@/app/FormError";
import Link from "next/link";
import { notFound } from "next/navigation";
import { saveDrinkAction, setDrinkFeaturedAction, setDrinkSoldOutAction } from "@/app/admin/menu-actions";
import { backdropFor, categoryIcon } from "@/app/bontea/menuArt";
import { db } from "@/db/client";
import { requireOwner } from "@/lib/auth";
import { pesoInput } from "@/lib/money";
import { strings } from "@/lib/strings";
import { ownerMenu } from "@/modules/menu";
import { objectStorage } from "@/storage/s3";
import { SaveBar } from "../SaveBar";
import { ArchiveDrink } from "./ArchiveDrink";
import { DrinkPhotoUpload } from "./DrinkPhotoUpload";
import "../menu.css";

const m = strings.admin.menu;

export default async function EditDrink({
  params,
  searchParams,
}: {
  params: Promise<{ drinkId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireOwner();
  const id = Number((await params).drinkId);
  const { error } = await searchParams;
  const { categories, drinks, groups, options, prices, drinkGroups } = await ownerMenu(db);
  const drink = drinks.find((d) => d.id === id);
  if (!drink) notFound();

  const cat = categories.find((c) => c.id === drink.categoryId);
  const categoryName = cat?.name ?? "";
  const isOn = (groupId: number) => drinkGroups.some((dg) => dg.drinkId === id && dg.groupId === groupId);
  // This Drink's own Sizes (each priced Size is an Option only this Drink uses), in their saved order.
  const sizes = options.flatMap((o) => prices.filter((p) => p.drinkId === id && p.sizeOptionId === o.id).map((p) => ({ ...o, price: p.price })));
  // Rows for adding Sizes: a new item gets its category's default Size names (prices blank) plus one blank, else two blanks.
  const starters = sizes.length ? [""] : cat?.defaultSizes.length ? [...cat.defaultSizes, ""] : ["", ""];
  const blanks = starters.map((name, i) => ({ key: `new-${i}`, name }));
  const state = [drink.archived ? m.archived : drink.soldOut ? m.soldOut : m.onSale, drink.featured && m.bestseller].filter(Boolean).join(" · ");

  return (
    <div className="ad-form-page">
      <Link className="sa-slip-back" href="/admin/menu">
        <svg className="k-i k-i-20" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M19 12H5 M11 6l-6 6 6 6" />
        </svg>
        {m.back}
      </Link>
      <div className="ad-head ad-head-tight">
        <div className="ad-head-txt">
          <h1 className="ad-title">{drink.name}</h1>
          <p className="ad-sub">
            {categoryName} · {state}
          </p>
        </div>
      </div>
      <FormError code={error} />
      <div className="ad-drink-grid">
        <div className="ad-drink-side">
          <section className="ad-card ad-photo" aria-labelledby="ad-photo-h">
            <h2 className="ad-h2" id="ad-photo-h">
              {m.photo}
            </h2>
            <DrinkPhotoUpload
              drinkId={id}
              photoUrl={drink.photoKey ? objectStorage.publicUrl(drink.photoKey) : null}
              name={drink.name}
              backdrop={backdropFor(drink.name)}
              icon={categoryIcon(categoryName)}
            />
          </section>
          <section className="ad-card" aria-labelledby="ad-avail-h">
            <h2 className="ad-h2" id="ad-avail-h">
              {m.availability}
            </h2>
            <div className="ad-toggle-row">
              <span>
                <strong>{m.onSale}</strong>
                <span className="ad-help-inline">{m.onSaleHelp}</span>
              </span>
              <form action={setDrinkSoldOutAction.bind(null, id, !drink.soldOut)}>
                <button type="submit" className="ad-switch" role="switch" aria-checked={!drink.soldOut} aria-label={m.onSaleLabel(drink.name)}>
                  <span />
                </button>
              </form>
            </div>
            <div className="ad-toggle-row">
              <span>
                <strong>{m.bestseller}</strong>
                <span className="ad-help-inline">{m.bestsellerHelp}</span>
              </span>
              <form action={setDrinkFeaturedAction.bind(null, id, !drink.featured)}>
                <button type="submit" className="ad-switch" role="switch" aria-checked={drink.featured} aria-label={m.bestsellerLabel(drink.name)}>
                  <span />
                </button>
              </form>
            </div>
            {!drink.archived && <ArchiveDrink drinkId={id} name={drink.name} />}
          </section>
        </div>

        <form id="ad-drink-form" className="ad-drink-main" action={saveDrinkAction.bind(null, id)}>
          <section className="ad-card ad-fields" aria-labelledby="ad-det-h">
            <h2 className="ad-h2" id="ad-det-h">
              {m.details}
            </h2>
            <div className="bt-field">
              <label htmlFor="ad-dk-name">{m.name}</label>
              <input id="ad-dk-name" name="name" defaultValue={drink.name} required maxLength={200} />
            </div>
            <div className="bt-field">
              <label htmlFor="ad-dk-desc">{m.description}</label>
              <textarea id="ad-dk-desc" name="description" rows={3} maxLength={200} defaultValue={drink.description} />
            </div>
            <label className="ad-select ad-select-block">
              <span>{m.category}</span>
              <select name="categoryId" defaultValue={drink.categoryId}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </section>

          <section className="ad-card" aria-labelledby="ad-price-h">
            <h2 className="ad-h2" id="ad-price-h">
              {m.prices}
            </h2>
            <p className="ad-help">{m.sizesHelp}</p>
            <div className="ad-price-row">
              {sizes.map((o) => (
                <div key={o.id} className="ad-money-field">
                  <input className="ad-size-name" name={`size-${o.id}`} defaultValue={o.name} required maxLength={200} aria-label={m.sizeName(o.name)} />
                  <span className="ad-money-in">
                    <span aria-hidden="true">₱</span>
                    {/* Blank means "not sold in this Size"; the action parses pesos. */}
                    <input name={`price-${o.id}`} inputMode="decimal" defaultValue={pesoInput(o.price)} aria-label={m.sizePrice(o.name)} />
                  </span>
                </div>
              ))}
              {blanks.map(({ key, name }) => (
                <div key={key} className="ad-money-field">
                  <input className="ad-size-name" name={`size-${key}`} defaultValue={name} placeholder={m.newSize} maxLength={200} aria-label={name ? m.sizeName(name) : m.newSizeName} />
                  <span className="ad-money-in">
                    <span aria-hidden="true">₱</span>
                    <input name={`price-${key}`} inputMode="decimal" aria-label={name ? m.sizePrice(name) : m.newSizePrice} />
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="ad-card" aria-labelledby="ad-og-h">
            <h2 className="ad-h2" id="ad-og-h">
              {m.optionGroups}
            </h2>
            <p className="ad-help">{m.groupsHelp}</p>
            <div className="ad-checks">
              {groups.filter((g) => g.kind !== "size").map((g) => (
                <label key={g.id} className="ad-check">
                  <input type="checkbox" name="groupId" value={g.id} defaultChecked={isOn(g.id)} />
                  <span>
                    <strong>{g.name}</strong>
                    <span>
                      {options
                        .filter((o) => o.groupId === g.id)
                        .map((o) => o.name)
                        .join(", ")}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </section>
        </form>
      </div>
      <SaveBar formId="ad-drink-form" />
    </div>
  );
}
