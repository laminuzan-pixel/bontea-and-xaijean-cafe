"use client";
import { DrinkPhoto } from "@/app/DrinkPhoto";
import { useEffect, useRef, useState } from "react";
import { Button, Notice, QuantityStepper } from "@/app/bontea/ds";
import { formatPeso } from "@/lib/money";
import { strings } from "@/lib/strings";
import { defaultLine, tryPriceLine, type CartLine } from "@/modules/pricing";
import { LineOptions } from "../LineOptions";
import { backdropFor } from "../bontea/menuArt";
import { leaveAnimation } from "../leaveAnimation";
import type { KioskDrink } from "./KioskApp";

const k = strings.kiosk;

/** The Drink's photo on its backdrop circle (kb-art, kb-thumb); just the circle when there's no photo yet. */
export const DrinkArt = ({ drink, className }: { drink: { name: string; photoUrl: string | null }; className: string }) => (
  <span className={`${className} bd-${backdropFor(drink.name)}`}>{drink.photoUrl && <DrinkPhoto src={drink.photoUrl} sizes={className === "kb-thumb" ? "44px" : "120px"} />}</span>
);

/** Drink options over the Menu: a drawer from the right on tablet and desktop, a bottom sheet on a phone (bontea-kiosk.css). */
export function DrinkSheet(props: { drink: KioskDrink; drinks: KioskDrink[]; categoryName?: string; onClose: () => void; onAdd: (line: CartLine) => void }) {
  const { drink, onClose } = props;
  const [line, setLine] = useState(() => defaultLine(drink));
  const priced = line && tryPriceLine(props.drinks, line);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null); // a ref, so React's dev double-mount doesn't take the Close button for it

  // Focus moves in, the page behind stops scrolling, and focus goes back to the Drink on close.
  useEffect(() => {
    opener.current ??= document.activeElement;
    document.body.style.overflow = "hidden";
    closeBtn.current?.focus();
    return () => {
      document.body.style.overflow = "";
      const back = opener.current;
      requestAnimationFrame(() => back instanceof HTMLElement && back.focus()); // after the Menu drops `inert`
    };
  }, []);

  return (
    <div ref={leaveAnimation} className="k-ovl kb-ovl" role="dialog" aria-modal="true" aria-label={drink.name} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <button type="button" className="k-scrim" aria-label={k.close} tabIndex={-1} onClick={onClose} />
      <div className="kb-drawer">
        <button type="button" ref={closeBtn} className="k-close" aria-label={k.close} onClick={onClose}>
          <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M18 6 6 18 M6 6l12 12" />
          </svg>
        </button>
        <div className="kb-dhead">
          <DrinkArt drink={drink} className="kb-art" />
          <div style={{ minWidth: 0 }}>
            {props.categoryName && <p className="k-over">{props.categoryName}</p>}
            <h2 className="k-title" style={{ marginTop: 2, fontSize: 24, lineHeight: "30px" }}>
              {drink.name}
            </h2>
            <p className="k-price" style={{ margin: "6px 0 0" }}>
              <small>{k.fromWord}</small>
              {formatPeso(drink.fromPrice)}
            </p>
          </div>
        </div>
        <div className="kb-drawer-scroll">
          <div className="kb-dopts">
            {drink.description && (
              <p className="k-muted" style={{ margin: 0, fontSize: 16, lineHeight: "24px" }}>
                {drink.description}
              </p>
            )}
            {line ? <LineOptions drink={drink} line={line} onChange={setLine} /> : <Notice tone="warning">{k.cantOrder}</Notice>}
          </div>
        </div>
        {line && (
          <div className="k-sheet-foot">
            <QuantityStepper value={line.quantity} max={99} onChange={(n) => setLine({ ...line, quantity: n })} size="kiosk" label={k.quantity} />
            <Button
              size="kiosk-lg"
              disabled={!priced}
              trailing={priced && formatPeso(priced.lineTotal)}
              aria-label={priced ? k.addToCart(formatPeso(priced.lineTotal)) : k.cantOrder}
              onClick={() => props.onAdd(line)}
            >
              {k.addToCartShort}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
