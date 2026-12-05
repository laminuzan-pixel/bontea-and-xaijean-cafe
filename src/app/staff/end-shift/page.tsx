import { requireStaff } from "@/lib/auth";
import { shopOnce } from "@/lib/shop";
import { EndShiftForm } from "./EndShiftForm";

export default async function EndShift() {
  const [me, shop] = await Promise.all([requireStaff(), shopOnce()]);
  return <EndShiftForm staffName={me.name} shopName={shop.name} />;
}
