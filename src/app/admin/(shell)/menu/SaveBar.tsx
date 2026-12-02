"use client";
import { useEffect, useState } from "react";
import { strings } from "@/lib/strings";

const m = strings.admin.menu;

/**
 * The canvas Save bar for the form with id `formId`: shows once any of its fields changes (fields may sit outside the
 * form via the form attribute), and hides on Save or Discard.
 */
export function SaveBar({ formId }: { formId: string }) {
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    const form = document.getElementById(formId);
    const touched = (e: Event) => {
      if ((e.target as HTMLInputElement).form === form) setDirty(true);
    };
    // After the event: React builds the FormData from the submitter, which must still be in the page.
    const clean = () => setTimeout(() => setDirty(false));
    document.addEventListener("input", touched);
    document.addEventListener("change", touched);
    form?.addEventListener("submit", clean);
    form?.addEventListener("reset", clean);
    return () => {
      document.removeEventListener("input", touched);
      document.removeEventListener("change", touched);
      form?.removeEventListener("submit", clean);
      form?.removeEventListener("reset", clean);
    };
  }, [formId]);
  if (!dirty) return null;
  return (
    <div className="ad-savebar" role="status">
      <span>{m.unsaved}</span>
      <button type="reset" form={formId} className="bt-btn bt-btn-ghost">
        {m.discard}
      </button>
      <button type="submit" form={formId} className="bt-btn bt-btn-primary">
        {strings.admin.save}
      </button>
    </div>
  );
}
