"use client";
import { useEffect, useRef, useState } from "react";
import { createOptionGroupAction } from "@/app/admin/menu-actions";
import { TextField } from "@/app/bontea/ds";
import { strings } from "@/lib/strings";

const o = strings.admin.options;

/** The Option groups title row and its New Option group card (canvas: in the page, under the title). */
export function NewOptionGroup({ groupCount }: { groupCount: number }) {
  const [open, setOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (open) heading.current?.focus();
  }, [open]);
  // A new group came back from the server: the card is done.
  useEffect(() => setOpen(false), [groupCount]);

  return (
    <>
      <div className="ad-head">
        <div className="ad-head-txt">
          <h1 className="ad-title">{o.title}</h1>
          <p className="ad-sub">{o.help}</p>
        </div>
        <div className="ad-head-tools">
          <button type="button" className="bt-btn bt-btn-primary ad-new" onClick={() => setOpen(true)} aria-expanded={open}>
            <svg className="k-i k-i-20" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 5v14 M5 12h14" />
            </svg>
            <span>{o.newGroup}</span>
          </button>
        </div>
      </div>
      {open && (
        <form className="ad-card ad-newgroup" aria-labelledby="ad-ng-h" action={createOptionGroupAction}>
          <h2 className="ad-h2" id="ad-ng-h" tabIndex={-1} ref={heading}>
            {o.newGroup}
          </h2>
          <TextField label={o.groupName} name="name" placeholder={o.groupNamePlaceholder} required maxLength={200} autoComplete="off" />
          <fieldset className="ad-radios">
            <legend>{o.kind}</legend>
            {(["size", "single", "multi"] as const).map((k) => (
              <label key={k} className="ad-radio">
                <input type="radio" name="kind" value={k} defaultChecked={k === "single"} />
                <span>
                  <strong>{o.kindChoices[k].label}</strong>
                  <span>{o.kindChoices[k].sub}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <label className="ad-check ad-check-plain">
            <input type="checkbox" name="required" defaultChecked />
            <span>
              <strong>{o.required}</strong>
            </span>
          </label>
          <div className="ad-confirm-row">
            <button type="button" className="bt-btn bt-btn-ghost" onClick={() => setOpen(false)}>
              {strings.admin.menu.cancel}
            </button>
            <button type="submit" className="bt-btn bt-btn-primary">
              {o.create}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
