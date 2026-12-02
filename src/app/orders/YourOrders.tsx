"use client";
import { DrinkPhoto } from "@/app/DrinkPhoto";
import { useEffect, useState } from "react";
import { EmptyState, StatusBadge } from "@/app/bontea/ds";
import { backdropFor } from "@/app/bontea/menuArt";
import { savedOrdersAction } from "@/app/kiosk-actions";
import { loadOrders, type SavedOrder } from "@/app/kiosk/storage";
import { formatPeso } from "@/lib/money";
import { strings } from "@/lib/strings";
import { placedWhen } from "../order/headline";

const k = strings.kiosk;
const MAX_THUMBS = 3;

type Details = NonNullable<Awaited<ReturnType<typeof savedOrdersAction>>[number]>;
type Row = { saved: SavedOrder; d: Details | null };

/** The saved Orders as cards. If the server can't be reached, each still shows its number and time and opens its page. */
export function YourOrders() {
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    const saved = loadOrders();
    if (!saved.length) return setRows([]);
    savedOrdersAction(saved.map((s) => s.token)).then(
      (ds) => setRows(saved.map((s, i) => ({ saved: s, d: ds[i] ?? null }))),
      () => setRows(saved.map((s) => ({ saved: s, d: null }))),
    );
  }, []);

  if (!rows) return null;
  if (!rows.length)
    return (
      <div className="k-card" style={{ marginTop: 20, display: "flex", flexDirection: "column", alignItems: "center" }}>
        <EmptyState title={k.noOrders} body={k.noOrdersBody} />
        <a className="bt-btn bt-btn-primary bt-btn-kiosk" href="/">
          {k.seeMenu}
        </a>
      </div>
    );
  return (
    <>
      <div className="yo-list">
        {rows.map((r) => (
          <OrderCard key={r.saved.token} {...r} />
        ))}
      </div>
      <p className="k-muted" style={{ margin: "24px 0 0", fontSize: 14, lineHeight: "20px", maxWidth: "60ch" }}>
        {k.ordersKeptHere}
      </p>
    </>
  );
}

function OrderCard({ saved, d }: Row) {
  const no = strings.orderNumber(saved.orderNumber);
  const when = placedWhen(saved.placedAt);
  if (!d)
    return (
      <a className="yo-card" href={`/order/${saved.token}`}>
        <div className="yo-top">
          <span className="yo-no">{no}</span>
        </div>
        <div className="yo-foot">
          <span>{when}</span>
        </div>
      </a>
    );
  const status = strings.orderStatus[d.status];
  const total = formatPeso(d.total);
  return (
    <a className="yo-card" href={`/order/${saved.token}`} aria-label={k.orderCardLabel(no, status, total)}>
      <div className="yo-top">
        <span className="yo-no">{no}</span>
        <StatusBadge status={d.status} label={status} />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <span className="yo-thumbs" aria-hidden="true">
          {d.lines.slice(0, MAX_THUMBS).map((l, i) => (
            <span key={l.id} className={`bd-${backdropFor(l.drinkName)}`}>
              {d.photos[i] && <DrinkPhoto src={d.photos[i]} sizes="46px" />}
            </span>
          ))}
        </span>
        <span style={{ minWidth: 0, paddingLeft: 8 }}>
          <span style={{ display: "block", fontWeight: 600, fontSize: 15 }}>
            {d.lines.map((l) => (l.quantity > 1 ? `${l.drinkName} ×${l.quantity}` : l.drinkName)).join(", ")}
          </span>
          <span className="k-muted" style={{ fontSize: 14 }}>
            {k.orderCardFulfil(
              d.lines.reduce((n, l) => n + l.quantity, 0),
              d.fulfillment === "delivery",
            )}
          </span>
        </span>
      </div>
      <div className="yo-foot">
        <span>{when}</span>
        <strong>{total}</strong>
      </div>
    </a>
  );
}
