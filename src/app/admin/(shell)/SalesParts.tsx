"use client";
import { useState } from "react";
import { EmptyState } from "@/app/bontea/ds";
import { strings } from "@/lib/strings";
import { AdminDialog } from "../AdminDialog";
import { I, Ic } from "./icons";

const r = strings.admin.reports;
const s = strings.admin.salesHome;

export type HourBar = { hour: string; value: string; orders: number; tip: string; d: string; hx: number };

/** Sales by hour: a bar chart that can switch to a table (one series, so the title names it and there's no legend). */
export function HoursCard(p: { bars: HourBar[]; slot: number; peak: string; peakValue: string; scaleTop: string; label: string }) {
  const [table, setTable] = useState(false);
  const any = p.bars.some((b) => b.orders > 0);
  const step = Math.ceil(p.bars.length / 12); // at most 12 hour labels
  return (
    <section className="ad-card ad-hours" aria-labelledby="ad-hours-h">
      <div className="ad-card-head">
        <h2 className="ad-h2" id="ad-hours-h">
          {r.byHour}
        </h2>
        {any && (
          <button type="button" className="ad-link" aria-pressed={table} onClick={() => setTable(!table)}>
            {table ? s.showChart : r.showTable}
          </button>
        )}
      </div>
      {!any ? (
        <EmptyState title={r.noSales} body={s.noSalesBody} />
      ) : (
        <>
          <p className="ad-peak">
            {r.peak(p.peak, "")}
            <strong>{p.peakValue}</strong>
          </p>
          {table ? (
            <div role="table" className="ad-table ad-table-tight" aria-label={r.byHour}>
              <div className="ad-tr" role="row">
                <span role="columnheader" className="ad-th">
                  {r.hour}
                </span>
                <span role="columnheader" className="ad-th ad-num">
                  {r.sales}
                </span>
                <span role="columnheader" className="ad-th ad-num">
                  {r.orders}
                </span>
              </div>
              {p.bars.map((b) => (
                <div key={b.hour} className="ad-tr" role="row">
                  <span role="cell" className="ad-td">
                    {b.hour}
                  </span>
                  <span role="cell" className="ad-td ad-num">
                    {b.value}
                  </span>
                  <span role="cell" className="ad-td ad-num">
                    {b.orders}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="ad-chart">
              <span className="ad-chart-max">{p.scaleTop}</span>
              <svg className="ad-chart-svg" viewBox="0 0 600 200" role="img" aria-label={p.label}>
                <path className="ad-grid" d="M0 10.5H600 M0 100.5H600" />
                {p.bars.map((b) => (
                  <g key={b.hour} className="ad-bar" tabIndex={0} aria-label={b.tip}>
                    <title>{b.tip}</title>
                    <rect className="ad-bar-hit" x={b.hx} y={0} width={p.slot} height={190} />
                    <path className="ad-bar-fill" d={b.d} />
                  </g>
                ))}
                <path className="ad-base" d="M0 190.5H600" />
              </svg>
              <div className="ad-chart-x" aria-hidden="true" style={{ gridTemplateColumns: `repeat(${p.bars.length}, minmax(0, 1fr))` }}>
                {p.bars.map((b, i) => (
                  <span key={b.hour} className={(i / step) % 2 === 1 ? "is-alt" : undefined}>
                    {i % step === 0 ? b.hour : ""}
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/** One Download CSV button for the page; each report is its own file, so it opens a short list. */
export function CsvButton({ links }: { links: { label: string; href: string }[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="bt-btn bt-btn-secondary ad-csv" aria-label={r.csv} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Ic d={I.download} size={20} />
        <span>{r.csv}</span>
      </button>
      {open && (
        <AdminDialog title={r.csv} description={s.csvHelp} icon={<Ic d={I.download} />} onClose={() => setOpen(false)}>
          <div className="ad-csv-list">
            {links.map((l) => (
              <a key={l.href} className="ad-sheet-item" href={l.href} download>
                <Ic d={I.download} />
                {l.label}
              </a>
            ))}
          </div>
        </AdminDialog>
      )}
    </>
  );
}
