import { db } from "@/db/client";
import { requireStaff } from "@/lib/auth";
import { getShop } from "@/modules/shop";
import { boardAction } from "../board-actions";
import { CurrentOrderProvider } from "./CurrentOrder";
import { StaffShell } from "./StaffShell";
import "../../bontea-kiosk.css";
import "../staff.css";

/** Staff app shell on a Shop device: Take order and Order board tabs, Kiosk pause, Done today, Switch staff, End shift. */
export default async function StaffApp({ children }: { children: React.ReactNode }) {
  const me = await requireStaff();
  const [shop, board] = await Promise.all([getShop(db), boardAction()]);
  if (!board.changed) throw new Error("boardAction() with no version always reads the Orders");
  return (
    <StaffShell staffName={me.name} shopName={shop.name} initial={board}>
      <CurrentOrderProvider>{children}</CurrentOrderProvider>
    </StaffShell>
  );
}
