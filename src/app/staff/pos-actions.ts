"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { requireStaff } from "@/lib/auth";
import { attempt } from "@/lib/errors";
import { parsePeso } from "@/lib/money";
import { menuChanged } from "@/lib/shop";
import * as menu from "@/modules/menu";
import * as ordering from "@/modules/ordering";
import { endShift } from "@/modules/shifts";

/** Rings up the ticket: paid on the spot, so it goes straight to Brewing. Recorded against this Staff member's Shift. */
export async function ringUpAction(input: ordering.CounterOrderInput) {
  const me = await requireStaff();
  return attempt(async () => {
    const o = await ordering.ringUpCounterOrder(db, me, input, new Date());
    return { id: o.id, orderNumber: o.orderNumber };
  });
}

// Sold out mode (story 52): Staff can stop the Kiosk selling a Drink or Add-on without calling the Owner.
export async function setDrinkSoldOutAction(drinkId: number, soldOut: boolean) {
  await requireStaff();
  await menu.setDrinkSoldOut(db, Number(drinkId), soldOut === true);
  menuChanged();
  revalidatePath("/staff");
}
export async function setOptionSoldOutAction(optionId: number, soldOut: boolean) {
  await requireStaff();
  await menu.setOptionSoldOut(db, Number(optionId), soldOut === true);
  menuChanged();
  revalidatePath("/staff");
}

/** Ends the Shift with the counted cash. The Staff session dies with the Shift, so the next page asks for a PIN. */
export async function endShiftAction(_prev: unknown, form: FormData) {
  const me = await requireStaff();
  const counted = parsePeso(String(form.get("counted") ?? "")) ?? NaN;
  return attempt(() => endShift(db, me.shiftId, counted, new Date()));
}
