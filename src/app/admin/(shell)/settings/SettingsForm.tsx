"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { ConfirmSubmit, SubmitButton } from "@/app/admin/ConfirmSubmit";
import { createDeliveryZoneAction, removePaymentQrAction, saveSettingsAction } from "@/app/admin/settings-actions";
import { Notice, TextField } from "@/app/bontea/ds";
import { errorMessage } from "@/lib/errors";
import { pesoInput } from "@/lib/money";
import { strings } from "@/lib/strings";
import type { DayHours } from "@/modules/shop";
import { PaymentQrForm } from "./PaymentQrForm";
import "./settings.css";

const t = strings.admin;
const s = t.settings;
const FORM = "settings"; // the one Save bar's form; the fields join it with form="settings"

type Zone = { id: number; name: string; fee: number; minimum: number | null; active: boolean };
type Shop = {
  name: string;
  address: string;
  vatRegistered: boolean;
  hours: DayHours[];
  zones: Zone[];
  qrs: { id: number; label: string; url: string }[];
};
type Failure = { section: string; message: string | null };

const sectionId = (section: string) => (section.startsWith("area-") ? "set-areas" : `set-${section}`);

function Switch({ on, label, onToggle }: { on: boolean; label: string; onToggle: () => void }) {
  return (
    <button type="button" className="ad-switch" role="switch" aria-checked={on} aria-label={label} onClick={onToggle}>
      <span />
    </button>
  );
}

/**
 * Shop details, Opening hours and the Delivery Areas table save together from one Save bar, only the sections that
 * changed. Adding a Delivery Area and adding or removing a payment QR code happen at once, as in the canvas.
 */
export function SettingsForm({ shop }: { shop: Shop }) {
  const [version, setVersion] = useState(0); // Discard remounts the fields with the saved values
  const [dirty, setDirty] = useState<ReadonlySet<string>>(new Set());
  const [failed, setFailed] = useState<Failure | null>(null);
  const [badDays, setBadDays] = useState<number[]>([]);
  const [saving, startSaving] = useTransition();
  const touch = (section: string) => !dirty.has(section) && setDirty(new Set(dirty).add(section));
  const clear = () => {
    setDirty(new Set());
    setFailed(null);
    setBadDays([]);
  };

  // onSubmit, not a form action: React resets a form after its action, which would throw away edits that failed to save.
  function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (saving) return;
    const form = new FormData(e.currentTarget);
    startSaving(async () => {
      const r = await saveSettingsAction([...dirty], form);
      if (r.ok) return clear();
      setFailed({ section: r.section, message: errorMessage(r.error) });
      setBadDays(
        r.error === "badHours"
          ? [0, 1, 2, 3, 4, 5, 6].filter((d) => {
              const [opens, closes] = [form.get(`opens-${d}`), form.get(`closes-${d}`)];
              return form.get(`open-${d}`) === "on" && !(opens && closes && opens !== closes);
            })
          : [],
      );
      document.getElementById(sectionId(r.section))?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }
  const failure = (section: string) => (failed && (failed.section === section || (section === "areas" && failed.section.startsWith("area-"))) ? failed.message : null);

  return (
    <div className="ad-form-page ad-settings">
      <div className="ad-head">
        <div className="ad-head-txt">
          <h1 className="ad-title">{s.title}</h1>
          <p className="ad-sub">{s.help}</p>
        </div>
      </div>
      <nav className="ad-chips ad-jump" aria-label={s.jump}>
        {(
          [
            ["set-details", s.details],
            ["set-hours", s.hours],
            ["set-areas", s.zones],
            ["set-qr", s.qrs],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" className="ad-cat" onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })}>
            <span className="ad-cat-name">{label}</span>
          </button>
        ))}
      </nav>
      <form id={FORM} onSubmit={save} hidden />
      <div className="ad-settings-grid">
        <Details key={`d${version}`} shop={shop} touch={() => touch("details")} error={failure("details")} />
        <Hours key={`h${version}`} hours={shop.hours} touch={() => touch("hours")} error={failure("hours")} badDays={badDays} />
        <Areas key={`a${version}`} zones={shop.zones} touch={(id) => touch(`area-${id}`)} error={failure("areas")} />
        <PaymentQrs qrs={shop.qrs} />
      </div>
      {dirty.size > 0 && (
        <div className="ad-savebar" role="status">
          <span>{s.unsaved}</span>
          <button
            type="button"
            className="bt-btn bt-btn-ghost"
            onClick={() => {
              clear();
              setVersion(version + 1);
            }}
          >
            {s.discard}
          </button>
          <button type="submit" form={FORM} className="bt-btn bt-btn-primary" aria-disabled={saving || undefined}>
            {t.save}
          </button>
        </div>
      )}
    </div>
  );
}

function Details({ shop, touch, error }: { shop: Shop; touch: () => void; error: string | null }) {
  const [vat, setVat] = useState(shop.vatRegistered);
  return (
    <section className="ad-card ad-fields" id="set-details" aria-labelledby="set-details-h" onChange={touch}>
      <h2 className="ad-h2" id="set-details-h">
        {s.details}
      </h2>
      <TextField label={s.shopName} name="name" form={FORM} defaultValue={shop.name} maxLength={200} required error={error ?? undefined} />
      <TextField label={s.address} name="address" form={FORM} defaultValue={shop.address} maxLength={200} />
      <div className="ad-toggle-row">
        <span>
          <strong>{s.vat}</strong>
          <span className="ad-help-inline">{s.vatHelp}</span>
        </span>
        <Switch
          on={vat}
          label={s.vat}
          onToggle={() => {
            setVat(!vat);
            touch();
          }}
        />
        {vat && <input type="hidden" name="vat" value="on" form={FORM} />}
      </div>
    </section>
  );
}

function Hours({ hours, touch, error, badDays }: { hours: DayHours[]; touch: () => void; error: string | null; badDays: number[] }) {
  const [open, setOpen] = useState(() => hours.map((h) => h !== null));
  const [switched, setSwitched] = useState<number | null>(null); // the day just switched on: only its times fade in (motion.css)
  return (
    <section className="ad-card" id="set-hours" aria-labelledby="set-hours-h">
      <h2 className="ad-h2" id="set-hours-h">
        {s.hours}
      </h2>
      <p className="ad-help">{s.hoursHelp}</p>
      {error && (
        <div id="set-hours-error">
          <Notice tone="danger">{error}</Notice>
        </div>
      )}
      <ul className="ad-hours-list" onChange={touch}>
        {s.weekdays.map((day, d) => {
          const bad = badDays.includes(d);
          const time = { form: FORM, "aria-invalid": bad || undefined, "aria-describedby": bad && error ? "set-hours-error" : undefined };
          return (
            <li key={day} className={`ad-hour${bad ? " is-bad" : open[d] ? "" : " is-off"}`}>
              <span className="ad-hour-day">{day}</span>
              <Switch
                on={open[d]}
                label={s.openOn(day)}
                onToggle={() => {
                  setOpen(open.map((o, i) => (i === d ? !o : o)));
                  setSwitched(d);
                  touch();
                }}
              />
              {open[d] ? (
                <span className={switched === d ? "ad-hour-times m-in" : "ad-hour-times"}>
                  <input type="hidden" name={`open-${d}`} value="on" form={FORM} />
                  <label>
                    <span className="ad-vh">{s.opensOn(day)}</span>
                    <input type="time" name={`opens-${d}`} defaultValue={hours[d]?.opens ?? "10:00"} {...time} />
                  </label>
                  <span aria-hidden="true">{s.to}</span>
                  <label>
                    <span className="ad-vh">{s.closesOn(day)}</span>
                    <input type="time" name={`closes-${d}`} defaultValue={hours[d]?.closes ?? "21:00"} {...time} />
                  </label>
                </span>
              ) : (
                <span className="ad-hour-closed">{s.closed}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const money = { inputMode: "decimal", form: FORM } as const;

function Areas({ zones, touch, error }: { zones: Zone[]; touch: (id: number) => void; error: string | null }) {
  const [on, setOn] = useState(() => zones.map((z) => z.active));
  const [adding, setAdding] = useState(false);
  const addLink = useRef<HTMLButtonElement>(null);
  const closeNew = () => {
    setAdding(false);
    requestAnimationFrame(() => addLink.current?.focus());
  };

  return (
    <section className="ad-card" id="set-areas" aria-labelledby="set-areas-h">
      <h2 className="ad-h2" id="set-areas-h">
        {s.zones}
      </h2>
      <p className="ad-help">{s.areasHelp}</p>
      {error && <Notice tone="danger">{error}</Notice>}
      <div role="table" className="ad-table ad-areas" aria-labelledby="set-areas-h">
        <div className="ad-tr" role="row">
          <span role="columnheader" className="ad-th">{s.zoneName}</span>
          <span role="columnheader" className="ad-th">{s.feeCol}</span>
          <span role="columnheader" className="ad-th">{s.minimumCol}</span>
          <span role="columnheader" className="ad-th">{s.onCol}</span>
        </div>
        {zones.map((z, i) => (
          <div key={z.id} className={`ad-tr${on[i] ? "" : " is-off"}`} role="row" onChange={() => touch(z.id)}>
            <span role="cell" className="ad-td">
              {/* Renaming stays possible, so the name is a field rather than the canvas's plain text. */}
              <label className="ad-mini-money">
                <span className="ad-vh">{s.areaName(z.name)}</span>
                <input className="ad-area-name" name={`name-${z.id}`} form={FORM} defaultValue={z.name} maxLength={200} required />
              </label>
            </span>
            <span role="cell" className="ad-td">
              <label className="ad-mini-money">
                <span className="ad-vh">{s.areaFee(z.name)}</span>
                <span aria-hidden="true">₱</span>
                <input name={`fee-${z.id}`} defaultValue={pesoInput(z.fee)} required {...money} />
              </label>
            </span>
            <span role="cell" className="ad-td">
              <label className="ad-mini-money">
                <span className="ad-vh">{s.areaMinimum(z.name)}</span>
                <span aria-hidden="true">₱</span>
                <input name={`minimum-${z.id}`} placeholder={s.none} defaultValue={z.minimum === null ? "" : pesoInput(z.minimum)} {...money} />
              </label>
            </span>
            <span role="cell" className="ad-td">
              <Switch
                on={on[i]}
                label={s.areaOn(z.name)}
                onToggle={() => {
                  setOn(on.map((o, j) => (j === i ? !o : o)));
                  touch(z.id);
                }}
              />
              {on[i] && <input type="hidden" name={`active-${z.id}`} value="on" form={FORM} />}
            </span>
          </div>
        ))}
      </div>
      {adding ? (
        <NewArea onClose={closeNew} />
      ) : (
        <button type="button" className="ad-link ad-add-link" ref={addLink} onClick={() => setAdding(true)}>
          <svg className="k-i k-i-20" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 5v14 M5 12h14" />
          </svg>
          {s.newZone}
        </button>
      )}
    </section>
  );
}

const isPeso = (v: string) => /^\s*\d+(\.\d{1,2})?\s*$/.test(v);

function NewArea({ onClose }: { onClose: () => void }) {
  const [v, setV] = useState({ name: "", fee: "", minimum: "" });
  const [error, setError] = useState<{ field: keyof typeof v; message: string | null } | null>(null);
  const head = useRef<HTMLElement>(null);
  useEffect(() => head.current?.focus(), []);
  const field = (key: keyof typeof v) => ({
    name: key,
    id: `new-area-${key}`,
    value: v[key],
    error: error?.field === key ? (error.message ?? undefined) : undefined,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      setV({ ...v, [key]: e.target.value });
      setError(null);
    },
  });
  async function add(form: FormData) {
    const r = await createDeliveryZoneAction(form);
    if (r.ok) return onClose();
    // Fee and minimum share one error code: point at whichever doesn't read as pesos.
    const on = r.error === "badPrice" ? (isPeso(v.fee) ? "minimum" : "fee") : "name";
    setError({ field: on, message: errorMessage(r.error) });
  }
  return (
    <form className="ad-inline-form ad-area-form" aria-labelledby="ad-na-h" action={add}>
      <strong id="ad-na-h" tabIndex={-1} ref={head}>
        {s.newZone}
      </strong>
      <div className="ad-area-fields">
        <TextField label={s.zoneName} maxLength={200} required {...field("name")} />
        <TextField label={s.fee} inputMode="decimal" required {...field("fee")} />
        <TextField label={s.minimum} inputMode="decimal" {...field("minimum")} />
      </div>
      <div className="ad-confirm-row">
        <button type="button" className="bt-btn bt-btn-ghost" onClick={onClose}>
          {s.cancel}
        </button>
        <SubmitButton className="bt-btn bt-btn-primary">{t.add}</SubmitButton>
      </div>
    </form>
  );
}

function PaymentQrs({ qrs }: { qrs: Shop["qrs"] }) {
  const [confirm, setConfirm] = useState<number | null>(null);
  return (
    <section className="ad-card" id="set-qr" aria-labelledby="set-qr-h">
      <h2 className="ad-h2" id="set-qr-h">
        {s.qrs}
      </h2>
      <p className="ad-help">{s.qrsHelp}</p>
      <div className="ad-qrs">
        {qrs.map((q) => (
          <div key={q.id} className="ad-qr">
            <img src={q.url} alt={s.qrAlt(q.label)} />
            <strong>{q.label}</strong>
            {confirm === q.id ? (
              <ConfirmSubmit
                small
                title={s.removeQrTitle(q.label)}
                keep={s.keep}
                confirm={s.remove}
                onKeep={() => {
                  setConfirm(null);
                  requestAnimationFrame(() => document.getElementById(`qr-remove-${q.id}`)?.focus());
                }}
                action={async () => {
                  await removePaymentQrAction(q.id);
                  setConfirm(null);
                }}
              />
            ) : (
              <button type="button" id={`qr-remove-${q.id}`} className="ad-link ad-danger-text" onClick={() => setConfirm(q.id)}>
                {s.remove}
                <span className="ad-vh"> {q.label}</span>
              </button>
            )}
          </div>
        ))}
        {qrs.length < 3 && <PaymentQrForm />}
      </div>
      {qrs.length >= 3 && <p className="ad-help">{s.qrFull}</p>}
    </section>
  );
}
