"use client";
import { useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";

/**
 * An in-page confirm (canvas ad-confirm) that replaces the button that asked. Focus moves to its question; Escape or
 * Keep calls onKeep, and the form's action runs only on the danger button.
 */
export function ConfirmSubmit(props: {
  title: string;
  body?: string;
  keep: string;
  confirm: string;
  small?: boolean;
  onKeep: () => void;
  action: () => Promise<void>;
}) {
  const head = useRef<HTMLElement>(null);
  useEffect(() => head.current?.focus(), []);
  const sm = props.small ? " bt-btn-sm" : "";
  return (
    <form
      action={props.action}
      className={`ad-confirm${props.small ? " ad-confirm-sm" : ""}`}
      role="alertdialog"
      aria-label={props.title}
      onKeyDown={(e) => e.key === "Escape" && props.onKeep()}
    >
      <strong tabIndex={-1} ref={head}>{props.title}</strong>
      {props.body && <p>{props.body}</p>}
      <div className="ad-confirm-row">
        <button type="button" className={`bt-btn bt-btn-ghost${sm}`} onClick={props.onKeep}>
          {props.keep}
        </button>
        <SubmitButton className={`bt-btn bt-btn-danger${sm}`}>{props.confirm}</SubmitButton>
      </div>
    </form>
  );
}

/** A submit button that ignores clicks while its form's action runs (aria-disabled, so it keeps focus for the result). */
export function SubmitButton({ className, children }: { className: string; children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} aria-disabled={pending || undefined} onClick={(e) => pending && e.preventDefault()}>
      {children}
    </button>
  );
}
