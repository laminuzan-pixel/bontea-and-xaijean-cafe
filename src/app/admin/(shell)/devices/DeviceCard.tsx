"use client";
import { useRef, useState } from "react";
import { ConfirmSubmit } from "@/app/admin/ConfirmSubmit";
import { deactivateDeviceAction } from "@/app/admin/settings-actions";
import { strings } from "@/lib/strings";

const d = strings.admin.devicesPage;

export function DeviceCard(x: { id: number; label: string; active: boolean; locked: boolean; sub: string }) {
  const [confirming, setConfirming] = useState(false);
  const offBtn = useRef<HTMLButtonElement>(null);
  const chip = !x.active ? ["ad-chip-off", d.inactive] : x.locked ? ["ad-chip-due", d.locked] : ["ad-chip-sent", d.active];

  return (
    <section className={`ad-card ad-personcard${x.active ? "" : " is-off"}`} aria-label={x.label}>
      <div className="ad-person-top">
        <span className="ad-devic" aria-hidden="true">
          <svg className="k-i" viewBox="0 0 24 24">
            <path d="M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z M11 18h2" />
          </svg>
        </span>
        <span className="ad-person-txt">
          <strong>{x.label}</strong>
          <span>{x.sub}</span>
        </span>
        <span className={`ad-chip ${chip[0]}`}>{chip[1]}</span>
      </div>
      {x.active && !confirming && (
        <div className="ad-person-acts">
          <button type="button" className="bt-btn bt-btn-ghost ad-danger-link" ref={offBtn} onClick={() => setConfirming(true)}>
            {d.deactivate}
            <span className="ad-vh"> {x.label}</span>
          </button>
        </div>
      )}
      {x.active && confirming && (
        <ConfirmSubmit
          title={d.deactivateTitle(x.label)}
          body={d.deactivateBody}
          keep={d.keep}
          confirm={d.deactivate}
          onKeep={() => {
            setConfirming(false);
            requestAnimationFrame(() => offBtn.current?.focus());
          }}
          action={async () => {
            await deactivateDeviceAction(x.id);
            setConfirming(false);
          }}
        />
      )}
    </section>
  );
}
