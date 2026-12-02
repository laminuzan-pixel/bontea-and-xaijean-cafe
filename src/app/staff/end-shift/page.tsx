import { db } from "@/db/client";
import { requireStaff } from "@/lib/auth";
import { getShop } from "@/modules/shop";
import { EndShiftForm } from "./EndShiftForm";

export default async function EndShift() {
  const [me, shop] = await Promise.all([requireStaff(), getShop(db)]);
  return <EndShiftForm staffName={me.name} shopName={shop.name} />;
}
