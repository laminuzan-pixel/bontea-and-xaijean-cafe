import { sql } from "drizzle-orm";
import type { Tx } from "@/db";
import { dailyCounter } from "@/db/schema";

/**
 * Next Order number for the Branch on a Manila date. A single upsert row-locks the counter,
 * so call it inside the transaction that inserts the Order.
 */
export async function nextOrderNumber(tx: Tx, branchId: number, date: string): Promise<number> {
  const [row] = await tx
    .insert(dailyCounter)
    .values({ branchId, date, lastNumber: 1 })
    .onConflictDoUpdate({
      target: [dailyCounter.branchId, dailyCounter.date],
      set: { lastNumber: sql`${dailyCounter.lastNumber} + 1` },
    })
    .returning({ n: dailyCounter.lastNumber });
  return row.n;
}
