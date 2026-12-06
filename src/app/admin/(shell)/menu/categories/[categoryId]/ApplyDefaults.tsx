"use client";
import { useState } from "react";
import { ConfirmSubmit } from "@/app/admin/ConfirmSubmit";
import { applyCategoryDefaultsAction } from "@/app/admin/menu-actions";
import { strings } from "@/lib/strings";

const m = strings.admin.menu;

/** "Apply to N items" with the in-page confirm naming what changes. */
export function ApplyDefaults({ categoryId, count, changes }: { categoryId: number; count: number; changes: string }) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button type="button" className="bt-btn bt-btn-secondary" onClick={() => setAsking(true)}>
        {m.apply(count)}
      </button>
    );
  return (
    <ConfirmSubmit
      title={m.applyAsk(count)}
      body={changes}
      keep={m.cancel}
      confirm={m.applyConfirm}
      onKeep={() => setAsking(false)}
      action={applyCategoryDefaultsAction.bind(null, categoryId)}
    />
  );
}
