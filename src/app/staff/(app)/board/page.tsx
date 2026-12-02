import { requireStaff } from "@/lib/auth";
import { Board } from "./Board";

// The Staff app shell polls the board data (it shows the open count on both tabs); the board reads it from there.
export default async function OrderBoard() {
  await requireStaff();
  return <Board />;
}
