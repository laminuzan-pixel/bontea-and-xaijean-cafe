"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Badge, EmptyState, QuantityStepper } from "@/app/bontea/ds";
import { formatPeso } from "@/lib/money";
import { strings } from "@/lib/strings";
import type { MenuDrink } from "@/modules/menu";
import { tryPriceLine, type CartLine } from "@/modules/pricing";
import { ALL_ICON, categoryIcon } from "../bontea/menuArt";
import type { placeOrderAction } from "../kiosk-actions";
import { KioskHeader } from "../KioskHeader";
import { useAutoScrollbars } from "../useAutoScrollbars";
import { Checkout } from "./Checkout";
import { DrinkArt, DrinkSheet } from "./DrinkSheet";
import { emptyCheckout, loadCart, loadCheckout, saveCart, saveCheckout } from "./storage";
import "./menu.css";

const k = strings.kiosk;

export type KioskDrink = MenuDrink & { photoUrl: string | null };
export type PlacedOrder = Extract<Awaited<ReturnType<typeof placeOrderAction>>, { ok: true }>["value"];
export type KioskData = {
  shopName: string;
  shopAddress: string; // the header line: "Open now · {address}"
  categories: { id: number; name: string; section: Section; drinks: KioskDrink[] }[];
  bestsellerIds: number[];
  zones: { id: number; name: string; fee: number; minimum: number | null }[];
  qrs: { id: number; label: string; url: string }[];
  /** Only on the shop's Kiosk tablet (KioskTablet), which takes over once an Order is placed. */
  tablet?: { placed: (order: PlacedOrder) => void };
};

/**
 * Menu → Drink sheet → checkout on one page. Views live in the query string (?drink=3, ?view=checkout) and change with
 * history.pushState, which Next keeps in sync without a server round trip; the phone's back button works.
 */
export function KioskApp(data: KioskData) {
  const params = useSearchParams();
  const drinks = useMemo(() => data.categories.flatMap((c) => c.drinks), [data.categories]);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [delivery, setDelivery] = useState(false);
  const [bump, setBump] = useState(0); // pops the cart count on each add
  useEffect(() => {
    setCart(loadCart());
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (loaded) saveCart(cart);
  }, [cart, loaded]);
  // Pickup/Delivery lives in the tab's saved checkout, so the cart panel and checkout step 2 always show the same choice.
  const view = params.get("view");
  useEffect(() => {
    if (view !== "checkout") setDelivery(loadCheckout()?.delivery ?? false);
  }, [view]);
  const chooseDelivery = (v: boolean) => {
    setDelivery(v);
    saveCheckout({ ...(loadCheckout() ?? emptyCheckout), delivery: v });
  };
  const canDeliver = data.zones.length > 0 && data.qrs.length > 0; // Delivery is always QR transfer
  useAutoScrollbars();

  const pushed = useRef(false);
  const go = (query: string, toTop: boolean) => {
    pushed.current = true;
    history.pushState(null, "", `?${query}`);
    if (toTop) window.scrollTo(0, 0);
  };
  const back = () => (pushed.current ? history.back() : history.replaceState(null, "", "/"));

  if (view === "checkout") {
    return <Checkout data={data} drinks={drinks} cart={cart} setCart={setCart} onBack={back} />;
  }
  const selected = drinks.find((d) => d.id === Number(params.get("drink")));
  return (
    <Menu
      data={data}
      drinks={drinks}
      cart={cart}
      setCart={setCart}
      delivery={delivery && canDeliver}
      setDelivery={chooseDelivery}
      bump={bump}
      onOpen={(id) => go(`drink=${id}`, false)}
      onCheckout={() => go("view=checkout", true)}
      sheet={
        selected && (
          <DrinkSheet
            key={selected.id}
            drink={selected}
            drinks={drinks}
            categoryName={data.categories.find((c) => c.id === selected.categoryId)?.name}
            onClose={back}
            onAdd={(line) => {
              setCart((c) => [...c, line]);
              setBump((b) => b + 1);
              back();
            }}
          />
        )
      }
    />
  );
}

// 24px line icons from the canvas.
const STAR = "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z";
const SEARCH = "M4 11a7 7 0 1 0 14 0a7 7 0 1 0 -14 0Z M20 20l-3.6-3.6";
const PLUS = "M12 5v14 M5 12h14";
const STORE = "M4 9l1.5-5h13L20 9 M5 9v11h14V9 M4 9h16 M10 20v-5h4v5";
const BIKE = "M2.5 17.5a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z M15.5 17.5a3 3 0 1 0 6 0a3 3 0 1 0 -6 0Z M5.5 17.5 9 10h6l3.5 7.5 M9 10 7.5 6H5 M15 6h2l1.5 4";
const Svg = ({ d, className = "k-i k-i-20" }: { d: string; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);

type Cat = "best" | "all" | number;
type Section = "drinks" | "food";

function Menu(props: {
  data: KioskData;
  drinks: KioskDrink[];
  cart: CartLine[];
  setCart: (fn: (c: CartLine[]) => CartLine[]) => void;
  delivery: boolean;
  setDelivery: (v: boolean) => void;
  bump: number;
  onOpen: (id: number) => void;
  onCheckout: () => void;
  sheet: React.ReactNode;
}) {
  const { data, drinks, cart } = props;
  const best = data.bestsellerIds.flatMap((id) => drinks.filter((d) => d.id === id));
  const [cat, setCat] = useState<Cat>(best.length ? "best" : "all");
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  // Drinks | Food: the switch shows only when both have something; "All" means all of the chosen section.
  const sections = [...new Set(data.categories.map((c) => c.section))];
  const [section, setSection] = useState<Section>(sections[0] ?? "drinks");
  const cats = data.categories.filter((c) => c.section === section);
  const inSection = cats.flatMap((c) => c.drinks);
  const allName = section === "food" ? k.allFood : k.allDrinks;

  const nav = [
    ...(best.length ? [{ id: "best" as Cat, name: k.bestsellers, short: k.bestShort, icon: STAR, count: null }] : []),
    ...(cats.length > 1 ? [{ id: "all" as Cat, name: allName, short: k.allShort, icon: ALL_ICON, count: inSection.length }] : []),
    ...cats.map((c) => ({ id: c.id as Cat, name: c.name, short: c.name, icon: categoryIcon(c.name), count: c.drinks.length })),
  ];
  const category = data.categories.find((c) => c.id === cat);
  const pickSection = (s: Section) => {
    setSection(s);
    setQuery("");
    const first = data.categories.filter((c) => c.section === s);
    setCat(first.length > 1 ? "all" : (first[0]?.id ?? "all"));
  };
  const [list, title, kicker] = q
    ? (() => {
        const found = drinks.filter((d) => d.name.toLowerCase().includes(q));
        return [found, k.resultsFor(query.trim()), k.drinkCount(found.length)] as const;
      })()
    : category
      ? [category.drinks, category.name, k.drinkCount(category.drinks.length)]
      : cat === "best"
        ? [best, k.bestsellers, k.craving]
        : [inSection, allName, k.drinkCount(inSection.length)];
  const pick = (id: Cat) => (setCat(id), setQuery(""));

  return (
    <div className="k-root kb-page">
      <div className="k-cq" inert={!!props.sheet}>
        <KioskHeader shopName={data.shopName} status={{ text: k.withAddress(k.openNow, data.shopAddress), open: true }} tablet={!!data.tablet}>
          <label className="k-search kb-search">
            <span className="k-vh">{k.search}</span>
            <Svg d={SEARCH} className="k-i" />
            <input type="search" placeholder={k.searchPlaceholder} value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
        </KioskHeader>
        <div className="k-wrap kb-body">
          <nav className="kb-rail" aria-label={k.categories}>
            <p className="k-over kb-rail-h">{k.menu}</p>
            {nav.map((c) => (
              <button key={c.id} type="button" className="kb-railbtn" aria-pressed={cat === c.id && !q} onClick={() => pick(c.id)}>
                <span className="kb-ic">
                  <Svg d={c.icon} />
                </span>
                <span className="kb-rail-full">{c.name}</span>
                <span className="kb-rail-short">{c.short}</span>
                <span className="k-cat-n">{c.count ?? ""}</span>
              </button>
            ))}
          </nav>
          <main className="kb-main">
            {sections.length > 1 && (
              <div className="kb-seg kb-sections" role="group" aria-label={k.sections}>
                {sections.map((s) => (
                  <button key={s} type="button" aria-pressed={section === s} onClick={() => pickSection(s)}>
                    {k.sectionNames[s]}
                  </button>
                ))}
              </div>
            )}
            <div className="k-scroller kb-chips" role="group" aria-label={k.categories}>
              {nav.map((c) => (
                <button key={c.id} type="button" className="k-cat" aria-pressed={cat === c.id && !q} onClick={() => pick(c.id)}>
                  <Svg d={c.icon} />
                  {c.name}
                </button>
              ))}
            </div>
            {drinks.length === 0 ? (
              <EmptyState title={k.menuEmpty} />
            ) : (
              <>
                <div className="kb-head">
                  <div>
                    <p className="k-over">{kicker}</p>
                    <h1 className="k-title" style={{ marginTop: 2 }}>
                      {title}
                    </h1>
                  </div>
                </div>
                <div className="kb-list">
                  {list.map((d) => (
                    <DrinkRow key={d.id} d={d} bestseller={data.bestsellerIds.includes(d.id)} onOpen={props.onOpen} />
                  ))}
                </div>
                {q && list.length === 0 && <EmptyState title={k.noResults} body={k.noResultsBody} />}
              </>
            )}
            <footer className="k-foot">
              <span>{k.withAddress(data.shopName, data.shopAddress)}</span>
              {!data.tablet && <a href="/privacy">{k.privacyLink}</a>}
            </footer>
          </main>
          <CartPanel {...props} />
        </div>
        <CartBar {...props} />
      </div>
      {props.sheet}
    </div>
  );
}

function DrinkRow({ d, bestseller, onOpen }: { d: KioskDrink; bestseller: boolean; onOpen: (id: number) => void }) {
  const price = formatPeso(d.fromPrice);
  return (
    <button type="button" className="kb-row" disabled={d.soldOut} onClick={() => onOpen(d.id)} aria-label={k.drinkLabel(d.name, price, d.soldOut)}>
      <DrinkArt drink={d} className="kb-art" />
      <span style={{ minWidth: 0 }}>
        <span className="kb-name">{d.name}</span>
        {d.description && <span className="kb-desc">{d.description}</span>}
        <span className="kb-line2">
          <span className="k-price">
            <small>{k.fromWord}</small>
            {price}
          </span>
          {bestseller && !d.featured && <Badge tone="lime">{k.bestseller}</Badge>}
          {d.featured && <Badge tone="forest">{k.featured}</Badge>}
          {d.soldOut && <Badge>{k.soldOut}</Badge>}
        </span>
      </span>
      {!d.soldOut && (
        <span className="kb-plus" aria-hidden="true">
          <Svg d={PLUS} className="k-i" />
        </span>
      )}
    </button>
  );
}

type CartProps = Parameters<typeof Menu>[0];

/** What's in the cart, priced from the menu; lines that can no longer be ordered price at 0 and say so. */
function cartTotals({ cart, drinks }: CartProps) {
  const priced = cart.map((l) => tryPriceLine(drinks, l));
  return {
    priced,
    count: cart.reduce((n, l) => n + l.quantity, 0),
    subtotal: formatPeso(priced.reduce((sum, p) => sum + (p?.lineTotal ?? 0), 0)),
  };
}

const checkoutLink = (onCheckout: () => void) => ({
  href: "?view=checkout",
  onClick: (e: React.MouseEvent) => (e.preventDefault(), onCheckout()),
});

function CartPanel(props: CartProps) {
  const { cart, drinks, delivery, setDelivery, setCart } = props;
  const { priced, count, subtotal } = cartTotals(props);
  const payHint = props.data.tablet ? k.tablet.payHint : delivery ? k.deliveryIsQr : props.data.qrs.length ? k.payPickupHint : k.noQrs;
  return (
    <aside className="kb-order" aria-label={k.yourCart}>
      <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
        <h2 className="k-h2">{k.yourCart}</h2>
        <span className="k-muted" style={{ fontSize: 14 }}>
          {k.drinkCount(count)}
        </span>
      </div>
      {props.data.zones.length > 0 && (
        <div className="kb-seg" role="group" aria-label={k.howToGet}>
          <button type="button" aria-pressed={!delivery} onClick={() => setDelivery(false)}>
            <Svg d={STORE} />
            {k.pickup}
          </button>
          <button type="button" aria-pressed={delivery} disabled={!props.data.qrs.length} onClick={() => setDelivery(true)}>
            <Svg d={BIKE} />
            {k.delivery}
          </button>
        </div>
      )}
      {count > 0 ? (
        <>
          <ul className="kb-lines">
            {cart.map((l, i) => {
              const p = priced[i];
              const d = drinks.find((x) => x.id === l.drinkId);
              const name = p?.drinkName ?? d?.name ?? k.unavailable;
              return (
                <li key={i} className="kb-line">
                  <DrinkArt drink={{ name, photoUrl: d?.photoUrl ?? null }} className="kb-thumb" />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <span className="kb-line-name">{name}</span>
                      {p && (
                        <span className="k-num" style={{ fontWeight: 600 }}>
                          {formatPeso(p.lineTotal)}
                        </span>
                      )}
                    </div>
                    <div className="kb-line-opts">{p ? [p.sizeName, ...p.options.map((o) => o.optionName)].join(" · ") : k.unavailable}</div>
                    <div className="kb-line-foot">
                      <QuantityStepper
                        value={l.quantity}
                        max={99}
                        label={k.quantity}
                        onChange={(n) => setCart((c) => c.map((x, j) => (j === i ? { ...x, quantity: n } : x)))}
                      />
                      <button type="button" className="kb-link-btn" aria-label={k.remove(name)} onClick={() => setCart((c) => c.filter((_, j) => j !== i))}>
                        {k.removeShort}
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="kb-sum">
            <div className="kb-sum-row">
              <span>{k.subtotal}</span>
              <span className="k-num">{subtotal}</span>
            </div>
            {delivery && (
              <div className="kb-sum-row">
                <span>{k.deliveryFee}</span>
                <span style={{ textAlign: "right" }}>{k.deliveryFeeLater}</span>
              </div>
            )}
          </div>
          <a className="bt-btn bt-btn-primary bt-btn-kiosk-lg bt-btn-block" aria-label={k.checkoutTotal(subtotal)} {...checkoutLink(props.onCheckout)}>
            {k.checkout}
            <span className="bt-btn-trail">{subtotal}</span>
          </a>
          <p className="kb-hint">{payHint}</p>
        </>
      ) : (
        <EmptyState title={k.hint.empty} body={k.cartEmptyBody} />
      )}
    </aside>
  );
}

/** Phone: the cart as a bar fixed to the bottom; View cart opens checkout (its first step is the cart). */
function CartBar(props: CartProps) {
  const { count, subtotal } = cartTotals(props);
  if (count === 0) return null;
  return (
    <div className="kb-bar">
      <span className={props.bump ? `k-count ${props.bump % 2 ? "k-pop" : "k-pop-b"}` : "k-count"}>{count}</span>
      <span className="kb-bar-info">
        <span className="k-muted" style={{ fontSize: 13 }}>
          {props.data.tablet ? k.drinkCount(count) : k.cartBarLabel(count, props.delivery)}
        </span>
        <strong className="k-num">{subtotal}</strong>
      </span>
      <a className="bt-btn bt-btn-primary bt-btn-kiosk" {...checkoutLink(props.onCheckout)}>
        {k.viewCart}
      </a>
    </div>
  );
}

export const BackIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M15 5l-7 7 7 7" />
  </svg>
);
