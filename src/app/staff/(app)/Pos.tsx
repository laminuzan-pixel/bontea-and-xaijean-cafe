"use client";
import { DrinkPhoto } from "@/app/DrinkPhoto";
import { useState } from "react";
import { Button, DrinkCard, EmptyState, Notice, QuantityStepper, TextField } from "@/app/bontea/ds";
import { ALL_ICON, backdropFor, categoryIcon } from "@/app/bontea/menuArt";
import { errorMessage } from "@/lib/errors";
import { formatPeso } from "@/lib/money";
import { strings } from "@/lib/strings";
import type { MenuDrink } from "@/modules/menu";
import { defaultLine, seniorPwdDiscount, tryPriceLine, type CartLine } from "@/modules/pricing";
import { ringUpAction, setDrinkSoldOutAction, setOptionSoldOutAction } from "../pos-actions";
import { useCurrentOrder } from "./CurrentOrder";
import { Dialog } from "./Dialog";
import { LineEdit } from "./LineEdit";
import { useStaff } from "./StaffShell";

const p = strings.staff.pos;
const k = strings.kiosk;

type Drink = MenuDrink & { photoUrl: string | null };
type Section = "drinks" | "food";

const sameChoices = (a: CartLine, b: CartLine) =>
  a.drinkId === b.drinkId &&
  a.sizeOptionId === b.sizeOptionId &&
  !!a.seniorPwd === !!b.seniorPwd &&
  [...a.optionIds].sort().join() === [...b.optionIds].sort().join();

// Size and Options by name, for a line the menu can no longer price (say, a Drink just marked Sold out)
const choicesOf = (d: MenuDrink, l: CartLine) =>
  [d.prices.find((x) => x.sizeOptionId === l.sizeOptionId)?.size, ...d.groups.flatMap((g) => g.options).filter((o) => l.optionIds.includes(o.id)).map((o) => o.name)]
    .filter(Boolean)
    .join(" · ");

/** POS · Counter intake (stories 44–52): a Drink opens with the usual choices picked, add it, edit lines, Take-out/Dine-in, Senior/PWD, pay in one tap. */
export function Pos(props: { vatRegistered: boolean; categories: { id: number; name: string; section: Section; drinks: Drink[] }[] }) {
  const drinks = props.categories.flatMap((c) => c.drinks);
  const { setTicketOpen, refresh, autoPrint } = useStaff();
  const order = useCurrentOrder();
  const [ticket, setTicket] = order.ticket;
  const [dineIn, setDineIn] = order.dineIn;
  const [customerName, setCustomerName] = order.customerName;
  const [senior, setSenior] = order.senior;
  const [editing, setEditing] = useState<number | null>(null);
  const [picking, setPicking] = useState<CartLine | null>(null); // a Drink being set up before it goes on the ticket
  const [seniorOpen, setSeniorOpen] = useState(false);
  // Drinks | Food, then a category in it; null = all of the section
  const sections = [...new Set(props.categories.map((c) => c.section))];
  const [section, setSection] = useState<Section>(sections[0] ?? "drinks");
  const [category, setCategory] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const [soldOutMode, setSoldOutMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [paying, setPaying] = useState(false);
  const [paid, setPaid] = useState("");
  const [payError, setPayError] = useState("");

  const q = query.trim().toLowerCase();
  const cats = props.categories.filter((c) => c.section === section);
  const inSection = cats.flatMap((c) => c.drinks);
  const tiles = q ? drinks.filter((d) => d.name.toLowerCase().includes(q)) : category === null ? inSection : inSection.filter((d) => d.categoryId === category);
  const nav = [
    ...(cats.length > 1 ? [{ id: null, name: section === "food" ? k.allFood : k.allDrinks, icon: ALL_ICON, n: inSection.length }] : []),
    ...cats.map((c) => ({ id: c.id as number | null, name: c.name, icon: categoryIcon(c.name), n: c.drinks.length })),
  ];
  const pickSection = (s: Section) => {
    const first = props.categories.filter((c) => c.section === s);
    setSection(s);
    setCategory(first.length > 1 ? null : (first[0]?.id ?? null));
    setQuery("");
  };
  const addOns = [...new Map(drinks.flatMap((d) => d.groups.filter((g) => g.kind === "multi").flatMap((g) => g.options)).map((o) => [o.id, o])).values()];

  const priced = ticket.map((l) => tryPriceLine(drinks, l));
  const subtotal = priced.reduce((sum, x) => sum + (x?.lineTotal ?? 0), 0);
  // The discount covers only the lines ticked as the holder's own Drinks (the law limits it to the holder's purchase).
  const holdersDrinks = senior ? priced.reduce((sum, x, i) => sum + (x && ticket[i].seniorPwd ? x.lineTotal : 0), 0) : 0;
  const discount = seniorPwdDiscount(holdersDrinks, props.vatRegistered);
  const total = subtotal - discount;
  const count = ticket.reduce((n, l) => n + l.quantity, 0);
  const empty = !ticket.length && !senior;
  const warn =
    !ticket.length || !senior
      ? ""
      : !senior.name.trim() || !senior.idNumber.trim()
        ? p.needHolderDetails
        : !ticket.some((l) => l.seniorPwd)
          ? p.needHolderDrinks
          : "";
  const canPay = ticket.length > 0 && priced.every(Boolean) && !warn && !busy;

  const setLine = (i: number, line: CartLine) => {
    setTicket((t) => t.map((x, j) => (j === i ? line : x)));
    setPaid("");
  };
  const removeLine = (i: number) => {
    setTicket((t) => t.filter((_, j) => j !== i));
    setEditing(null);
  };
  function add(line: CartLine) {
    const same = ticket.findIndex((x) => sameChoices(x, line));
    if (same >= 0) setLine(same, { ...ticket[same], quantity: Math.min(99, ticket[same].quantity + line.quantity) });
    else setTicket([...ticket, line]);
    setPicking(null);
    setPaid("");
    setPayError("");
  }
  function clear() {
    setTicket([]);
    setEditing(null);
    setDineIn(false);
    setCustomerName("");
    setSenior(null);
    setPaid("");
  }
  async function pay(paymentMethod: "cash" | "qr_transfer") {
    setBusy(true);
    setPaying(true);
    setPayError("");
    const lines = senior ? ticket : ticket.map((l) => ({ ...l, seniorPwd: false }));
    const ringUp = ringUpAction({ lines, paymentMethod, dineIn, customerName, seniorPwd: senior ?? undefined }).catch(() => null);
    autoPrint(ringUp.then((x) => (x?.ok ? x.value : null))); // before the wait: Chrome opens its printer picker only straight from the tap
    const r = await ringUp;
    setBusy(false);
    setPaying(false);
    if (r?.ok) {
      clear();
      setPaid(p.paid(strings.orderNumber(r.value.orderNumber)));
      refresh().catch(() => {}); // the board may be on its long closed-hours poll; the poll retries on failure
    } else {
      setPayError(errorMessage(r?.error) ?? k.actionFailed);
    }
  }
  const toggleSoldOut = (fn: () => Promise<void>) => {
    setBusy(true);
    fn().finally(() => setBusy(false));
  };
  function openSenior() {
    if (!senior) setSenior({ name: "", idNumber: "" });
    setSeniorOpen(true);
  }
  function closeSenior() {
    if (senior && !senior.name.trim() && !senior.idNumber.trim()) setSenior(null); // nothing entered: no discount
    setSeniorOpen(false);
  }
  function removeSenior() {
    setSenior(null);
    setTicket((t) => t.map((l) => ({ ...l, seniorPwd: false })));
    setSeniorOpen(false);
  }

  const pickedDrink = picking && drinks.find((d) => d.id === picking.drinkId);
  const pickedPrice = picking && tryPriceLine(drinks, picking);
  const edited = editing === null ? null : ticket[editing];
  const editedDrink = edited && drinks.find((d) => d.id === edited.drinkId);

  return (
    <>
      <section className="sa-menu" aria-label={p.menu}>
        <div className="sa-menu-tools">
          <label className="k-search">
            <span className="k-vh">{p.search}</span>
            <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 11a7 7 0 1 0 14 0a7 7 0 1 0 -14 0Z M20 20l-3.6-3.6" />
            </svg>
            <input type="search" placeholder={p.search} value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <button type="button" className="sa-soldout" aria-pressed={soldOutMode} onClick={() => setSoldOutMode(!soldOutMode)}>
            <svg className="k-i k-i-20" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z M5.6 5.6l12.8 12.8" />
            </svg>
            <span>{soldOutMode ? p.soldOutModeDone : p.soldOutMode}</span>
          </button>
        </div>
        <nav className="sa-cats" aria-label={k.categories}>
          {sections.length > 1 && (
            <div className="sa-sections" role="group" aria-label={k.sections}>
              {sections.map((s) => (
                <button key={s} type="button" aria-pressed={section === s} onClick={() => pickSection(s)}>
                  <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
                    <path d={s === "food" ? categoryIcon("pizza") : categoryIcon("milk tea")} />
                  </svg>
                  {k.sectionNames[s]}
                </button>
              ))}
            </div>
          )}
          <p className="sa-cats-h">{k.sectionNames[section]}</p>
          <div className="sa-cat-list">
            {nav.map((c) => (
              <button key={c.id ?? "all"} type="button" className="sa-cat" aria-pressed={!q && category === c.id} onClick={() => (setCategory(c.id), setQuery(""))}>
                <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
                  <path d={c.icon} />
                </svg>
                <span className="sa-cat-name">{c.name}</span>
                <span className="sa-cat-n">{c.n}</span>
              </button>
            ))}
          </div>
        </nav>
        <div className="sa-menu-scroll">
          {soldOutMode && (
            <>
              <Notice tone="warning" title={p.soldOutMode}>
                {p.soldOutHelp}
              </Notice>
              <fieldset className="k-field sa-addons">
                <legend className="k-legend">{p.addOns}</legend>
                <div className="k-addons">
                  {addOns.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      className="sa-stock"
                      aria-pressed={o.soldOut}
                      disabled={busy}
                      onClick={() => toggleSoldOut(() => setOptionSoldOutAction(o.id, !o.soldOut))}
                    >
                      {o.name}
                      {o.soldOut && ` · ${k.soldOut}`}
                    </button>
                  ))}
                </div>
              </fieldset>
            </>
          )}
          <div className="sa-grid">
            {tiles.map((d) => (
              <div key={d.id} className={`sa-cardwrap${d.soldOut ? " is-out" : ""}`}>
                <DrinkCard
                  name={d.name}
                  price={formatPeso(d.fromPrice)}
                  image={d.photoUrl}
                  backdrop={backdropFor(d.name)}
                  soldOut={d.soldOut && !soldOutMode}
                  disabled={busy}
                  aria-pressed={soldOutMode ? d.soldOut : undefined}
                  onClick={() => (soldOutMode ? toggleSoldOut(() => setDrinkSoldOutAction(d.id, !d.soldOut)) : setPicking(defaultLine(d)))}
                />
                {soldOutMode && d.soldOut && <span className="sa-marked">{k.soldOut}</span>}
              </div>
            ))}
          </div>
          {tiles.length === 0 && (
            <p className="k-muted" role="status">
              {p.noMatch}
            </p>
          )}
        </div>
        <button type="button" className="sa-cartbar" onClick={() => setTicketOpen(true)}>
          <span className="k-count">{count}</span>
          <span>{p.order}</span>
          <strong>{formatPeso(total)}</strong>
        </button>
      </section>

      <aside className="sa-ticket" aria-labelledby="sa-ticket-h">
        <div className="sa-panel-head">
          <button type="button" className="sa-panel-back sa-phone-only" onClick={() => setTicketOpen(false)} aria-label={p.backToMenu}>
            <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M19 12H5 M11 6l-6 6 6 6" />
            </svg>
          </button>
          <h2 className="k-h2" id="sa-ticket-h">
            {p.order}
          </h2>
          <button type="button" className="sa-link" disabled={empty} onClick={clear}>
            {p.clear}
          </button>
        </div>
        <div className="sa-seg" role="group" aria-label={p.orderType}>
          <button type="button" aria-pressed={!dineIn} onClick={() => setDineIn(false)}>
            {p.takeOut}
          </button>
          <button type="button" aria-pressed={dineIn} onClick={() => setDineIn(true)}>
            {p.dineIn}
          </button>
        </div>
        <div className="sa-ticket-scroll">
          {empty && <EmptyState title={p.emptyTitle} body={p.empty} />}
          <ul className="sa-lines">
            {ticket.map((line, i) => {
              const x = priced[i];
              const d = drinks.find((y) => y.id === line.drinkId);
              const name = x?.drinkName ?? d?.name ?? k.unavailable;
              const choices = x ? [x.sizeName, ...x.options.map((o) => o.optionName)].join(" · ") : d ? choicesOf(d, line) : "";
              return (
                <li key={i} className="sa-line">
                  <button type="button" className="sa-line-main" aria-label={p.change(name)} onClick={() => setEditing(i)}>
                    <span className={`kb-thumb bd-${backdropFor(name)}`}>{d?.photoUrl && <DrinkPhoto src={d.photoUrl} sizes="44px" />}</span>
                    <span className="sa-line-txt">
                      <strong>{name}</strong>
                      {choices && <span>{choices}</span>}
                      {!x && <span className="sa-off">{k.unavailable}</span>}
                    </span>
                    <span className="sa-line-amt">{x ? formatPeso(x.lineTotal) : "—"}</span>
                  </button>
                  <div className="sa-line-foot">
                    <button type="button" className="sa-link" onClick={() => setEditing(i)}>
                      {p.changeShort}
                    </button>
                    <QuantityStepper
                      value={line.quantity}
                      min={0}
                      max={99}
                      label={k.quantity}
                      onChange={(n) => (n < 1 ? removeLine(i) : setLine(i, { ...line, quantity: n }))}
                    />
                  </div>
                  {senior && (
                    <label className="sa-holder">
                      <input type="checkbox" checked={!!line.seniorPwd} onChange={(e) => setLine(i, { ...line, seniorPwd: e.target.checked })} />
                      {p.holdersDrink}
                    </label>
                  )}
                </li>
              );
            })}
          </ul>
          <TextField label={p.customerName} value={customerName} onChange={(e) => setCustomerName(e.target.value)} maxLength={200} />
          <button type="button" className="sa-senior" aria-pressed={!!senior} onClick={openSenior}>
            <svg className="k-i k-i-20" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 5h18v14H3Z M6 10a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0Z M6 16h5 M15 10h3 M15 14h3" />
            </svg>
            <span>{senior ? p.seniorApplied(senior.name.trim()) : p.seniorPwd}</span>
          </button>
        </div>
        <div className="sa-pay">
          {paid && <Notice tone="success">{paid}</Notice>}
          {senior && (
            <div className="kb-sum-row">
              <span>{p.discount}</span>
              <span className="k-num">−{formatPeso(discount)}</span>
            </div>
          )}
          <div className="sa-total">
            <span>{k.total}</span>
            <strong>{formatPeso(total)}</strong>
          </div>
          {warn && (
            <p className="sa-warn" role="status">
              {warn}
            </p>
          )}
          {payError && <Notice tone="danger">{payError}</Notice>}
          {paying && (
            <p className="sa-saving" role="status">
              <svg className="k-i k-i-20 sa-spin" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M21 12a9 9 0 1 1-6.2-8.6" />
              </svg>
              {p.saving}
            </p>
          )}
          <div className="sa-pay-btns">
            <button type="button" className="sa-pay-btn sa-pay-cash" disabled={!canPay} onClick={() => pay("cash")}>
              <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M3 7h18v10H3Z M9.5 12a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0Z M6 10v4 M18 10v4" />
              </svg>
              {p.payCash}
            </button>
            <button type="button" className="sa-pay-btn sa-pay-qr" disabled={!canPay} onClick={() => pay("qr_transfer")}>
              <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 4h6v6H4Z M14 4h6v6h-6Z M4 14h6v6H4Z M14 14h2 M20 14v2 M14 18h2v2 M18 18h2v2" />
              </svg>
              {p.payQr}
            </button>
          </div>
        </div>
      </aside>

      {editing !== null && edited && (
        <Dialog title={editedDrink?.name ?? k.unavailable} onClose={() => setEditing(null)}>
          {editedDrink && <LineEdit drink={editedDrink} line={edited} onChange={(l) => setLine(editing, l)} />}
          <div className="sa-dlg-row">
            <Button variant="ghost" className="sa-act-danger" onClick={() => removeLine(editing)}>
              {k.removeShort}
            </Button>
            <Button onClick={() => setEditing(null)}>{p.done}</Button>
          </div>
        </Dialog>
      )}

      {picking && pickedDrink && (
        <Dialog title={pickedDrink.name} onClose={() => setPicking(null)}>
          <LineEdit drink={pickedDrink} line={picking} onChange={setPicking} />
          <div className="sa-dlg-row">
            <QuantityStepper value={picking.quantity} min={1} max={99} label={k.quantity} onChange={(n) => setPicking({ ...picking, quantity: n })} />
            <Button disabled={!pickedPrice} onClick={() => add(picking)}>
              {pickedPrice ? p.addToOrder(formatPeso(pickedPrice.lineTotal)) : p.addToOrderShort}
            </Button>
          </div>
        </Dialog>
      )}

      {seniorOpen && senior && (
        <Dialog title={p.discount} onClose={closeSenior}>
          <TextField label={p.holderName} value={senior.name} onChange={(e) => setSenior({ ...senior, name: e.target.value })} maxLength={200} />
          <TextField label={p.holderId} value={senior.idNumber} onChange={(e) => setSenior({ ...senior, idNumber: e.target.value })} maxLength={200} />
          <p className="k-muted sa-p">{p.tickHolders}</p>
          <div className="sa-dlg-row">
            <Button variant="ghost" className="sa-act-danger" onClick={removeSenior}>
              {p.removeSeniorPwd}
            </Button>
            <Button disabled={!senior.name.trim() || !senior.idNumber.trim()} onClick={() => setSeniorOpen(false)}>
              {p.done}
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
