"use client";
import { createContext, use, useState } from "react";
import type { CartLine } from "@/modules/pricing";

// Held in the Staff app layout, which stays mounted between tabs, so the order isn't lost on a visit to the Order board.
// Leaving the Staff app (Switch staff, End shift) unmounts it, so the next person starts empty.
function useOrderState() {
  return {
    ticket: useState<CartLine[]>([]),
    dineIn: useState(false),
    customerName: useState(""),
    senior: useState<{ name: string; idNumber: string } | null>(null),
  };
}

const CurrentOrderContext = createContext<ReturnType<typeof useOrderState> | null>(null);

export function CurrentOrderProvider({ children }: { children: React.ReactNode }) {
  return <CurrentOrderContext value={useOrderState()}>{children}</CurrentOrderContext>;
}

export function useCurrentOrder() {
  const order = use(CurrentOrderContext);
  if (!order) throw new Error("useCurrentOrder needs CurrentOrderProvider");
  return order;
}
