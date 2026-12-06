import { FormError } from "@/app/FormError";
import { db } from "@/db/client";
import { addOptionAction, saveOptionsAction, setOptionGroupActiveAction, setOptionSoldOutAction } from "@/app/admin/menu-actions";
import { requireOwner } from "@/lib/auth";
import { pesoInput } from "@/lib/money";
import { strings } from "@/lib/strings";
import { ownerMenu } from "@/modules/menu";
import { SaveBar } from "../SaveBar";
import { NewOptionGroup } from "./NewOptionGroup";
import "../menu.css";

const t = strings.admin;
const o = t.options;
const FORM = "ad-opts-form";

export default async function OptionGroups({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  await requireOwner();
  const { error } = await searchParams;
  const { groups: all, options, categories, categoryGroups } = await ownerMenu(db);
  const defaultIn = (groupId: number) =>
    categories.filter((c) => categoryGroups.some((x) => x.categoryId === c.id && x.groupId === groupId)).map((c) => c.name).join(", ");
  const groups = all.filter((g) => g.kind !== "size"); // Sizes are set per Drink on its Edit page

  return (
    <div className="ad-form-page">
      <NewOptionGroup groupCount={all.length} />
      <FormError code={error} />
      {/* Every Option's name and price belongs to this one form (form attribute), saved by the Save bar. */}
      <form id={FORM} action={saveOptionsAction} />
      <div className="ad-groups">
        {groups.map((g) => {
          const own = options.filter((x) => x.groupId === g.id);
          return (
            <section key={g.id} className={g.active ? "ad-card ad-group" : "ad-card ad-group ad-group-off"} aria-label={g.name}>
              <div className="ad-group-head">
                <div>
                  <h2 className="ad-h2">{g.name}</h2>
                  <p className="ad-help ad-help-flush">
                    {o.kinds[g.kind]}
                    {defaultIn(g.id) && ` · ${o.defaultIn(defaultIn(g.id))}`}
                  </p>
                </div>
                <div className="ad-group-tools">
                  {g.active ? (
                    <span className={g.required ? "ad-chip ad-chip-sent" : "ad-chip"}>{g.required ? o.required : o.optional}</span>
                  ) : (
                    <span className="ad-chip ad-chip-off">{o.groupOff}</span>
                  )}
                  <form action={setOptionGroupActiveAction.bind(null, g.id, !g.active)}>
                    <button type="submit" className="ad-switch" role="switch" aria-checked={g.active} aria-label={o.groupOnLabel(g.name)}>
                      <span />
                    </button>
                  </form>
                </div>
              </div>
              {!g.active && <p className="ad-help ad-group-off-help">{o.groupOffHelp}</p>}
              <ul className="ad-opts">
                {own.length === 0 && <li className="ad-opt ad-help ad-help-flush">{o.noOptions}</li>}
                {own.map((opt) => (
                  <li key={opt.id} className="ad-opt">
                    <label className="ad-opt-name">
                      <span className="ad-vh">{o.optionName}</span>
                      <input form={FORM} name={`name-${opt.id}`} defaultValue={opt.name} required maxLength={200} />
                    </label>
                    <label className="ad-opt-price">
                      <span className="ad-vh">{o.priceLabel(opt.name)}</span>
                      <span aria-hidden="true">+₱</span>
                      <input form={FORM} name={`price-${opt.id}`} inputMode="decimal" defaultValue={pesoInput(opt.extraPrice)} />
                    </label>
                    <form action={setOptionSoldOutAction.bind(null, opt.id, !opt.soldOut)}>
                      <button type="submit" className="ad-switch" role="switch" aria-checked={!opt.soldOut} aria-label={t.menu.onSaleLabel(opt.name)}>
                        <span />
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
              <form className="ad-addopt" action={addOptionAction.bind(null, g.id)}>
                <label className="ad-opt-name">
                  <span className="ad-vh">{o.newOptionIn(g.name)}</span>
                  <input name="name" placeholder={o.newOption} required maxLength={200} />
                </label>
                <button type="submit" className="bt-btn bt-btn-secondary">
                  {t.add}
                </button>
              </form>
            </section>
          );
        })}
      </div>
      <SaveBar formId={FORM} />
    </div>
  );
}
