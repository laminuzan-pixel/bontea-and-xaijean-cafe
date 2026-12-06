"use client";
import { DrinkPhoto } from "@/app/DrinkPhoto";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AdminDialog } from "@/app/admin/AdminDialog";
import {
  createDrinkAction,
  saveCategoriesAction,
  setMenuDrinkFeaturedAction,
  setMenuDrinkSoldOutAction,
} from "@/app/admin/menu-actions";
import { EmptyState, TextField } from "@/app/bontea/ds";
import { strings } from "@/lib/strings";

const m = strings.admin.menu;

type Category = { id: number; name: string; section: "drinks" | "food"; count: number };
type Card = {
  id: number;
  name: string;
  categoryId: number;
  soldOut: boolean;
  featured: boolean;
  archived: boolean;
  photoUrl: string | null;
  backdrop: string;
  icon: string;
  price: string;
  more: string;
};

const Svg = ({ d, size }: { d: string; size?: 20 }) => (
  <svg className={size ? "k-i k-i-20" : "k-i"} viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);
const PLUS = "M12 5v14 M5 12h14";

/** Menu & pricing (canvas Admin, view "menu"): search, category filter, Drink cards, and the New Drink and Edit categories dialogs. */
export function MenuBrowser(props: { summary: string; categories: Category[]; total: number; drinks: Card[] }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<number | null>(null);
  const [dialog, setDialog] = useState<"new" | "cats" | null>(null);
  // A save redirects back here with fresh data (or an ?error); either way the dialog is done.
  useEffect(() => setDialog(null), [props.drinks, props.categories]);

  const query = q.trim().toLowerCase();
  const list = props.drinks.filter((d) => (query ? d.name.toLowerCase().includes(query) : cat === null || d.categoryId === cat));
  const openNew = () => setDialog("new");

  return (
    <div className="ad-menu">
      <div className="ad-head">
        <div className="ad-head-txt">
          <h1 className="ad-title">{m.title}</h1>
          <p className="ad-sub">{props.summary}</p>
        </div>
        <div className="ad-head-tools">
          <label className="k-search ad-search">
            <Svg size={20} d="M11 18a7 7 0 1 0 0-14a7 7 0 1 0 0 14Z M20 20l-4-4" />
            <span className="ad-vh">{m.search}</span>
            <input type="search" placeholder={m.search} value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <button type="button" className="bt-btn bt-btn-primary ad-new" onClick={openNew}>
            <Svg size={20} d={PLUS} />
            <span>{m.newDrink}</span>
          </button>
        </div>
      </div>
      <div className="ad-menu-body">
        <nav className="ad-cats" aria-label={m.categoriesNav}>
          {[{ id: null, name: m.all, count: props.total }, ...props.categories].map((c) => (
            <button
              key={c.id ?? "all"}
              type="button"
              className="ad-cat"
              aria-pressed={!query && cat === c.id}
              onClick={() => {
                setCat(c.id);
                setQ("");
              }}
            >
              <span className="ad-cat-name">{c.name}</span>
              <span className="ad-cat-n">{c.count}</span>
            </button>
          ))}
          <button type="button" className="ad-link ad-cats-edit" onClick={() => setDialog("cats")}>
            {m.editCategories}
          </button>
        </nav>
        <div className="ad-drinks">
          {list.length === 0 && query && <EmptyState title={m.noMatch} body={m.noMatchBody} />}
          <div className="ad-cards">
            <button type="button" className="ad-newcard" onClick={openNew}>
              <svg viewBox="0 0 64 64" aria-hidden="true">
                <circle cx="32" cy="32" r="28" fill="#e5f0e3" />
                <path d="M32 20v24 M20 32h24" stroke="#1c723f" strokeWidth="4" strokeLinecap="round" />
              </svg>
              <span>{m.newDrink}</span>
            </button>
            {list.map((d) => (
              <DrinkCard key={d.id} d={d} />
            ))}
          </div>
        </div>
      </div>
      {dialog === "new" && <NewDrinkDialog categories={props.categories} initial={cat} onClose={() => setDialog(null)} />}
      {dialog === "cats" && <CategoriesDialog categories={props.categories} onClose={() => setDialog(null)} />}
    </div>
  );
}

function DrinkCard({ d }: { d: Card }) {
  const off = d.soldOut || d.archived;
  return (
    <article className={`ad-dcard${off ? " is-off" : ""}`}>
      <div className={`ad-dcard-art ad-bd-${d.backdrop}`}>
        {d.photoUrl ? (
          <DrinkPhoto src={d.photoUrl} sizes="112px" />
        ) : (
          <svg className="k-i ad-art-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d={d.icon} />
          </svg>
        )}
        {d.archived ? <span className="ad-chip">{m.archived}</span> : d.soldOut && <span className="ad-chip ad-chip-off">{m.soldOut}</span>}
      </div>
      <div className="ad-dcard-body">
        <h3 className="ad-dcard-name">{d.name}</h3>
        <p className="ad-dcard-price">
          {d.price}
          {d.more && <span className="k-muted">{d.more}</span>}
        </p>
      </div>
      <div className="ad-dcard-foot">
        {d.archived ? (
          <span className="ad-dcard-on ad-dcard-pad">{m.archived}</span>
        ) : (
          <>
            <form action={setMenuDrinkSoldOutAction.bind(null, d.id, !d.soldOut)}>
              <button type="submit" className="ad-switch" role="switch" aria-checked={!d.soldOut} aria-label={m.onSaleLabel(d.name)}>
                <span />
              </button>
            </form>
            <span className="ad-dcard-on">{d.soldOut ? m.soldOut : m.onSale}</span>
            <form action={setMenuDrinkFeaturedAction.bind(null, d.id, !d.featured)}>
              <button type="submit" className="ad-star" aria-pressed={d.featured} aria-label={m.bestsellerLabel(d.name)}>
                <Svg size={20} d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z" />
              </button>
            </form>
          </>
        )}
        <Link className="ad-iconbtn" href={`/admin/menu/${d.id}`} aria-label={m.editLabel(d.name)}>
          <Svg size={20} d="M4 20h4L19 9l-4-4L4 16Z M13.5 6.5l4 4" />
        </Link>
      </div>
    </article>
  );
}

function NewDrinkDialog({ categories, initial, onClose }: { categories: Category[]; initial: number | null; onClose: () => void }) {
  return (
    <AdminDialog
      title={m.newDrink}
      description={m.newDrinkHelp}
      icon={<Svg d="M5 8h11l-1.3 12.2a1 1 0 0 1-1 .8H7.3a1 1 0 0 1-1-.8Z M4 8h13 M11 8l1.5-6 M19 3v6 M16 6h6" />}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="bt-btn bt-btn-ghost" onClick={onClose}>
            {m.cancel}
          </button>
          <button type="submit" form="ad-new-drink" className="bt-btn bt-btn-primary" disabled={categories.length === 0}>
            {m.createDrink}
          </button>
        </>
      }
    >
      <form id="ad-new-drink" action={createDrinkAction} className="ad-fields">
        <TextField label={m.name} name="name" placeholder={m.namePlaceholder} required maxLength={200} autoComplete="off" />
        {categories.length === 0 ? (
          <p className="ad-help ad-help-flush">{m.noCategories}</p>
        ) : (
          <label className="ad-select ad-select-block">
            <span>{m.category}</span>
            <select name="categoryId" defaultValue={initial ?? categories[0].id} required>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="bt-field">
          <label htmlFor="ad-nd-desc">{m.description}</label>
          <textarea id="ad-nd-desc" name="description" rows={3} maxLength={200} aria-describedby="ad-nd-desc-hint" />
          <span id="ad-nd-desc-hint" className="bt-field-hint">
            {m.descriptionHint}
          </span>
        </div>
        <ol className="ad-dlg-steps" aria-label={m.stepsLabel}>
          {m.steps.map((s, i) => (
            <li key={s} className={i === 0 ? "is-now" : undefined}>
              <span aria-hidden="true">{i + 1}</span>
              {s}
            </li>
          ))}
        </ol>
      </form>
    </AdminDialog>
  );
}

type Row = { key: string; id: number | null; name: string; section: Category["section"]; count: number | null };

function CategoriesDialog({ categories, onClose }: { categories: Category[]; onClose: () => void }) {
  const [rows, setRows] = useState<Row[]>(() => categories.map((c) => ({ key: String(c.id), id: c.id, name: c.name, section: c.section, count: c.count })));
  const [draft, setDraft] = useState("");
  const move = (from: number, to: number) =>
    setRows((r) => {
      const next = r.slice();
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  const add = () => {
    if (!draft.trim()) return;
    setRows((r) => [...r, { key: `new-${r.length}-${draft}`, id: null, name: draft.trim(), section: "drinks", count: null }]);
    setDraft("");
  };

  return (
    <AdminDialog
      title={m.editCategories}
      description={m.categoriesHelp}
      icon={<Svg d="M9 6h11 M9 12h11 M9 18h11 M4 6h.01 M4 12h.01 M4 18h.01" />}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="bt-btn bt-btn-ghost" onClick={onClose}>
            {m.cancel}
          </button>
          <button type="submit" form="ad-cats-form" className="bt-btn bt-btn-primary">
            {m.saveCategories}
          </button>
        </>
      }
    >
      <form id="ad-cats-form" action={saveCategoriesAction}>
        <ol className="ad-catedit">
          {rows.map((c, i) => (
            <li key={c.key}>
              <span className="ad-catedit-no" aria-hidden="true">
                {i + 1}
              </span>
              <label className="ad-opt-name">
                <span className="ad-vh">{m.categoryName}</span>
                <input type="hidden" name="id" value={c.id ?? ""} />
                <input
                  name="name"
                  value={c.name}
                  required
                  maxLength={200}
                  onChange={(e) => setRows((r) => r.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))}
                />
              </label>
              <select
                className="ad-catedit-sec"
                name="section"
                value={c.section}
                aria-label={m.categorySection(c.name)}
                onChange={(e) => setRows((r) => r.map((x, j) => (j === i ? { ...x, section: e.target.value as Row["section"] } : x)))}
              >
                <option value="drinks">{strings.kiosk.sectionNames.drinks}</option>
                <option value="food">{strings.kiosk.sectionNames.food}</option>
              </select>
              <span className="ad-catedit-n">
                {c.count === null ? (
                  m.newCategory
                ) : (
                  <>
                    {m.drinkCount(c.count)} ·{" "}
                    <Link href={`/admin/menu/categories/${c.id}`} aria-label={m.defaultsLabel(c.name)}>
                      {m.defaults}
                    </Link>
                  </>
                )}
              </span>
              <span className="ad-catedit-move">
                <button type="button" className="ad-iconbtn" aria-label={strings.admin.moveUp(c.name)} disabled={i === 0} onClick={() => move(i, i - 1)}>
                  <Svg size={20} d="M12 19V5 M6 11l6-6 6 6" />
                </button>
                <button
                  type="button"
                  className="ad-iconbtn"
                  aria-label={strings.admin.moveDown(c.name)}
                  disabled={i === rows.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  <Svg size={20} d="M12 5v14 M6 13l6 6 6-6" />
                </button>
              </span>
            </li>
          ))}
        </ol>
      </form>
      <div className="ad-catedit-add">
        <span className="ad-catedit-no ad-catedit-plus" aria-hidden="true">
          <Svg size={20} d={PLUS} />
        </span>
        <label className="ad-opt-name">
          <span className="ad-vh">{m.newCategory}</span>
          <input
            placeholder={m.newCategory}
            value={draft}
            maxLength={200}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
        </label>
        <button type="button" className="bt-btn bt-btn-secondary" onClick={add}>
          {strings.admin.add}
        </button>
      </div>
    </AdminDialog>
  );
}
