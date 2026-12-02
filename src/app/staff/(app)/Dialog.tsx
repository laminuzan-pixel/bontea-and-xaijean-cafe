"use client";
import { createContext, use, useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { strings } from "@/lib/strings";
import { leaveAnimation } from "../../leaveAnimation";

// Dialogs render into a host outside the page container (.k-cq): a size container would trap position: fixed.
export const DialogHost = createContext<HTMLElement | null>(null);

/** A Staff app dialog: a bottom sheet on a phone, centered from 600px (staff.css). Focus goes to the heading, back to the opener on close; Escape closes. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const host = use(DialogHost);
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    heading.current?.focus({ preventScroll: true });
    return () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  if (!host) return null;
  return createPortal(
    <div ref={leaveAnimation} className="k-ovl sa-ovl" role="dialog" aria-modal="true" aria-labelledby={id} onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <button type="button" className="k-scrim" aria-label={strings.staff.close} tabIndex={-1} onClick={onClose} />
      <div className="sa-dialog">
        <div className="sa-dlg-head">
          <h2 className="k-h2" id={id} tabIndex={-1} ref={heading}>
            {title}
          </h2>
          <button type="button" className="sa-panel-back" aria-label={strings.staff.close} onClick={onClose}>
            <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M18 6 6 18 M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="sa-dlg-body">{children}</div>
      </div>
    </div>,
    host,
  );
}
