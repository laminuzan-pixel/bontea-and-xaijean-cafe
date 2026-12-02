"use client";

/** A filter select that applies on change, like the canvas (its form still has a Filter button without JavaScript). */
export function FilterSelect(props: { name: string; defaultValue: string; children: React.ReactNode }) {
  return <select {...props} onChange={(e) => e.currentTarget.form?.requestSubmit()} />;
}
