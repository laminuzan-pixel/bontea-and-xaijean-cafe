"use client";
import Link from "next/link";
import { strings } from "@/lib/strings";

const t = strings.staff.tabs;

/** Take order and Order board: the route is the tab. A bottom bar on a phone, pills in the dark header from 768px. */
export function StaffTabs({ view, openCount }: { view: "pos" | "board" | "slip"; openCount: number }) {
  return (
    <nav className="sa-tabs" aria-label={t.label}>
      <Link href="/staff" className="sa-tab" aria-current={view === "pos" ? "page" : undefined}>
        <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 8h12l-1.4 12.2a1 1 0 0 1-1 .8H8.4a1 1 0 0 1-1-.8Z M5 8h14 M13 8l2-6 M9.5 17h.01 M12 18h.01 M14.5 17h.01" />
        </svg>
        <span>{t.pos}</span>
      </Link>
      <Link href="/staff/board" className="sa-tab" aria-current={view === "board" ? "page" : undefined}>
        <svg className="k-i" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 4h4v16H4Z M10 4h4v11h-4Z M16 4h4v14h-4Z" />
        </svg>
        <span>{t.board}</span>
        <span className="sa-tab-n">{openCount}</span>
      </Link>
    </nav>
  );
}
