"use client";
import { ChoiceChips } from "@/app/bontea/ds";
import { formatPeso } from "@/lib/money";
import { strings } from "@/lib/strings";
import type { MenuDrink } from "@/modules/menu";
import type { CartLine } from "@/modules/pricing";

const k = strings.kiosk;
const extra = (soldOut: boolean, price: number) => (soldOut ? k.soldOut : price > 0 ? `+${formatPeso(price)}` : undefined);

/** A Drink's Option groups in the Kiosk's Drink sheet, as the design system's chips (the Staff app has its own LineEdit); styles: bontea-kiosk.css. */
export function LineOptions({ drink, line, onChange }: { drink: MenuDrink; line: CartLine; onChange: (line: CartLine) => void }) {
  const toggle = (id: number) =>
    onChange({ ...line, optionIds: line.optionIds.includes(id) ? line.optionIds.filter((x) => x !== id) : [...line.optionIds, id] });
  const choose = (groupOptionIds: number[], id: number, required: boolean) =>
    line.optionIds.includes(id)
      ? !required && toggle(id) // an optional pick-one can be cleared by tapping it again
      : onChange({ ...line, optionIds: [...line.optionIds.filter((x) => !groupOptionIds.includes(x)), id] });

  return drink.groups.map((g) =>
    g.kind === "size" ? (
      <ChoiceChips
        key={g.id}
        label={g.name}
        hint={k.pickOne}
        size="kiosk"
        options={drink.prices.map((p) => ({
          value: String(p.sizeOptionId),
          label: p.size,
          extra: extra(p.soldOut, p.price - drink.fromPrice),
          disabled: p.soldOut,
        }))}
        value={String(line.sizeOptionId)}
        onChange={(v) => onChange({ ...line, sizeOptionId: Number(v) })}
      />
    ) : g.kind === "single" ? (
      <ChoiceChips
        key={g.id}
        label={g.name}
        hint={g.required ? k.pickOne : k.optionalPickOne}
        size="kiosk"
        options={g.options.map((o) => ({ value: String(o.id), label: o.name, extra: extra(o.soldOut, o.extraPrice), disabled: o.soldOut }))}
        value={g.options.find((o) => line.optionIds.includes(o.id))?.id.toString() ?? null}
        onChange={(v) =>
          choose(
            g.options.map((o) => o.id),
            Number(v),
            g.required,
          )
        }
      />
    ) : (
      <fieldset key={g.id} className="k-field">
        <legend className="k-legend">
          {g.name} <span>{k.optionalPickAny}</span>
        </legend>
        <div className="k-addons">
          {g.options.map((o) => {
            const on = line.optionIds.includes(o.id);
            return (
              <button key={o.id} type="button" className="k-add" aria-pressed={on} disabled={o.soldOut} onClick={() => toggle(o.id)}>
                <span className="k-box" aria-hidden="true">
                  {on && (
                    <svg className="k-i" viewBox="0 0 24 24" style={{ width: 14, height: 14, strokeWidth: 3 }}>
                      <path d="M5 12.5l4.5 4.5L19 7.5" />
                    </svg>
                  )}
                </span>
                {o.name} <span className="k-add-x">{extra(o.soldOut, o.extraPrice)}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
    ),
  );
}
