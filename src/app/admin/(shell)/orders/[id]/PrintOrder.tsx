"use client";
import { I, Ic } from "../../icons";

export function PrintOrder({ label }: { label: string }) {
  return (
    <button type="button" className="bt-btn bt-btn-primary" onClick={() => window.print()}>
      <Ic d={I.print} size={20} />
      {label}
    </button>
  );
}
