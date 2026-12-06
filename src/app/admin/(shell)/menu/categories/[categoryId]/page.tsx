import Link from "next/link";
import { notFound } from "next/navigation";
import { FormError } from "@/app/FormError";
import { saveCategoryDefaultsAction } from "@/app/admin/menu-actions";
import { db } from "@/db/client";
import { requireOwner } from "@/lib/auth";
import { strings } from "@/lib/strings";
import { ownerMenu } from "@/modules/menu";
import { SaveBar } from "../../SaveBar";
import { ApplyDefaults } from "./ApplyDefaults";
import "../../menu.css";

const m = strings.admin.menu;
const FORM = "ad-catdef-form";

/** A category's defaults: the Option groups and Size names its new items start with, and applying the groups to its items. */
export default async function CategoryDefaults({
  params,
  searchParams,
}: {
  params: Promise<{ categoryId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  await requireOwner();
  const id = Number((await params).categoryId);
  const { error } = await searchParams;
  const { categories, drinks, groups, options, drinkGroups, categoryGroups } = await ownerMenu(db);
  const cat = categories.find((c) => c.id === id);
  if (!cat) notFound();

  const pickable = groups.filter((g) => g.kind !== "size");
  const defaults = categoryGroups.filter((x) => x.categoryId === id).map((x) => x.groupId);
  const items = drinks.filter((d) => d.categoryId === id && !d.archived);
  // What Apply would change, per group: defaults an item lacks, and other non-size groups it has on.
  const onFor = (drinkId: number) => drinkGroups.filter((x) => x.drinkId === drinkId).map((x) => x.groupId);
  const changes = pickable.flatMap((g) => {
    const n = items.filter((d) => defaults.includes(g.id) !== onFor(d.id).includes(g.id)).length;
    return n ? [defaults.includes(g.id) ? m.applyAdds(g.name, n) : m.applyRemoves(g.name, n)] : [];
  });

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
          <h1 className="ad-title">{m.defaultsTitle(cat.name)}</h1>
          <p className="ad-sub">
            {strings.kiosk.sectionNames[cat.section]} · {m.defaultsSub}
          </p>
        </div>
      </div>
      <FormError code={error} />
      <form id={FORM} className="ad-drink-main" action={saveCategoryDefaultsAction.bind(null, id)}>
        <section className="ad-card" aria-labelledby="ad-cd-og-h">
          <h2 className="ad-h2" id="ad-cd-og-h">
            {m.defaultGroups}
          </h2>
          <p className="ad-help">{pickable.length ? m.defaultGroupsHelp : m.noGroups}</p>
          <div className="ad-checks">
            {pickable.map((g) => (
              <label key={g.id} className="ad-check">
                <input type="checkbox" name="groupId" value={g.id} defaultChecked={defaults.includes(g.id)} />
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
        <section className="ad-card" aria-labelledby="ad-cd-sz-h">
          <h2 className="ad-h2" id="ad-cd-sz-h">
            {m.defaultSizes}
          </h2>
          <p className="ad-help">{m.defaultSizesHelp}</p>
          <div className="ad-price-row">
            {[...cat.defaultSizes, "", ""].map((name, i) => (
              <div key={i} className="ad-money-field">
                <input
                  className="ad-size-name"
                  name="sizeName"
                  defaultValue={name}
                  placeholder={name ? undefined : m.newSize}
                  maxLength={200}
                  aria-label={name ? m.defaultSizeName(name) : m.newDefaultSize}
                />
              </div>
            ))}
          </div>
        </section>
      </form>
      {items.length > 0 && (
        <section className="ad-card" aria-labelledby="ad-cd-ap-h">
          <h2 className="ad-h2" id="ad-cd-ap-h">
            {m.applyTitle}
          </h2>
          <p className="ad-help">{changes.length ? m.applyHelp : m.applyMatches}</p>
          {changes.length > 0 && <ApplyDefaults categoryId={id} count={items.length} changes={changes.join(" · ")} />}
        </section>
      )}
      <SaveBar formId={FORM} />
    </div>
  );
}
