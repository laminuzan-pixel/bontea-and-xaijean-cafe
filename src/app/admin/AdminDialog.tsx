"use client";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { strings } from "@/lib/strings";
import { leaveAnimation } from "../leaveAnimation";

/**
 * An Admin dialog from the canvas (admin-screens.css): a bottom sheet on a phone, centered from 600px.
 * Focus goes to the heading and back to the opener on close; Escape and the scrim close it. Rendered into <body>, outside the
 * page's size container, which would trap position: fixed.
 */
export function AdminDialog(props: {
  title: string;
  description?: string;
  icon?: React.ReactNode; // an svg.k-i for the round icon by the title
  onClose: () => void;
  children: React.ReactNode; // the body
  footer?: React.ReactNode; // the action buttons
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const id = useId();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!mounted) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    heading.current?.focus({ preventScroll: true });
    return () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, [mounted]);
  if (!mounted) return null;
  return createPortal(
    <div
      ref={leaveAnimation}
      className="k-ovl ad-ovl ad-ovl-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby={`${id}-h`}
      aria-describedby={props.description ? `${id}-p` : undefined}
      onKeyDown={(e) => e.key === "Escape" && props.onClose()}
    >
      <button type="button" className="k-scrim" aria-label={strings.admin.close} tabIndex={-1} onClick={props.onClose} />
      <div className="ad-dialog">
        <div className="ad-dlg-head">
          {props.icon && (
            <span className="ad-dlg-ic" aria-hidden="true">
              {props.icon}
            </span>
          )}
          <div className="ad-dlg-title">
            <h2 className="ad-h2" id={`${id}-h`} tabIndex={-1} ref={heading}>
              {props.title}
            </h2>
            {props.description && <p id={`${id}-p`}>{props.description}</p>}
          </div>
          <button type="button" className="ad-iconbtn ad-dlg-x" aria-label={strings.admin.close} onClick={props.onClose}>
            <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12 M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className="ad-dlg-body">{props.children}</div>
        {props.footer && <div className="ad-dlg-foot">{props.footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
