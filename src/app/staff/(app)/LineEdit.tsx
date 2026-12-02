"use client";
import { ChoiceChips } from "@/app/bontea/ds";
import { formatPeso } from "@/lib/money";
import { strings } from "@/lib/strings";
import type { MenuDrink } from "@/modules/menu";
import type { CartLine } from "@/modules/pricing";

const soldOut = strings.kiosk.soldOut;

/** A line's Option groups in the Change dialog, as the design system's chips. Same rules as the Kiosk's LineOptions. */
export function LineEdit({ drink, line, onChange }: { drink: MenuDrink; line: CartLine; onChange: (line: CartLine) => void }) {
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
        options={drink.prices.map((p) => ({
          value: String(p.sizeOptionId),
          label: p.size,
          extra: p.soldOut ? soldOut : p.price > drink.fromPrice ? `+${formatPeso(p.price - drink.fromPrice)}` : undefined,
          disabled: p.soldOut,
        }))}
        value={String(line.sizeOptionId)}
        onChange={(v) => onChange({ ...line, sizeOptionId: Number(v) })}
      />
    ) : g.kind === "single" ? (
      <ChoiceChips
        key={g.id}
        label={g.name}
        options={g.options.map((o) => ({
          value: String(o.id),
          label: o.name,
          extra: o.soldOut ? soldOut : o.extraPrice > 0 ? `+${formatPeso(o.extraPrice)}` : undefined,
          disabled: o.soldOut,
        }))}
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
        <legend className="k-legend">{g.name}</legend>
        <div className="k-addons">
          {g.options.map((o) => {
            const on = line.optionIds.includes(o.id);
            return (
              <button key={o.id} type="button" className="k-add" aria-pressed={on} disabled={o.soldOut && !on} onClick={() => toggle(o.id)}>
                <span>{o.name}</span>
                <span className="k-add-x">{o.soldOut ? soldOut : o.extraPrice > 0 ? `+${formatPeso(o.extraPrice)}` : ""}</span>
              </button>
            );
          })}
        </div>
      </fieldset>
    ),
  );
}
