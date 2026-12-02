"use client";
import { useEffect, useRef, useState } from "react";
import { archiveDrinkAction } from "@/app/admin/menu-actions";
import { strings } from "@/lib/strings";

const m = strings.admin.menu;

/** Archive Drink with the canvas's in-page confirm (never a browser pop-up); focus moves to the question. */
export function ArchiveDrink({ drinkId, name }: { drinkId: number; name: string }) {
  const [asking, setAsking] = useState(false);
  const question = useRef<HTMLElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const was = useRef(false);
  useEffect(() => {
    if (asking) question.current?.focus();
    else if (was.current) opener.current?.focus();
    was.current = asking;
  }, [asking]);

  if (!asking)
    return (
      <button ref={opener} type="button" className="bt-btn bt-btn-ghost ad-danger-link" onClick={() => setAsking(true)}>
        {m.archive}
      </button>
    );
  return (
    <div
      className="ad-confirm"
      role="alertdialog"
      aria-labelledby="ad-arch-h"
      aria-describedby="ad-arch-p"
      onKeyDown={(e) => e.key === "Escape" && setAsking(false)}
    >
      <strong id="ad-arch-h" tabIndex={-1} ref={question}>
        {m.archiveTitle(name)}
      </strong>
      <p id="ad-arch-p">{m.archiveHelp}</p>
      <form className="ad-confirm-row" action={archiveDrinkAction.bind(null, drinkId)}>
        <button type="button" className="bt-btn bt-btn-ghost" onClick={() => setAsking(false)}>
          {m.keepIt}
        </button>
        <button type="submit" className="bt-btn bt-btn-danger">
          {m.archive}
        </button>
      </form>
    </div>
  );
}
