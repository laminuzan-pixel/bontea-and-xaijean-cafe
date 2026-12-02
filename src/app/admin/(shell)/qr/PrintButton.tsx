"use client";

/** The page's Print button; print styles in admin-screens.css leave only the poster on paper. */
export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" className="bt-btn bt-btn-primary" onClick={() => window.print()}>
      <svg className="k-i k-i-20" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7 9V3h10v6 M7 17H4v-7h16v7h-3 M7 14h10v7H7Z" />
      </svg>
      {label}
    </button>
  );
}
