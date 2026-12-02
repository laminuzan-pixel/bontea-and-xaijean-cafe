import { lt, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { attemptLimit } from "@/db/schema";

export type Limit = { max: number; windowMs: number };

/** Counts one try for `key` and says whether it's within `max` per window. One statement, so racing tries all count. */
export async function allowAttempt(db: Db, key: string, { max, windowMs }: Limit, now: Date): Promise<boolean> {
  const resetAt = new Date(now.getTime() + windowMs);
  const expired = sql`${attemptLimit.resetAt} <= ${now}`;
  const [row] = await db
    .insert(attemptLimit)
    .values({ key, count: 1, resetAt })
    .onConflictDoUpdate({
      target: attemptLimit.key,
      set: {
        count: sql`case when ${expired} then 1 else ${attemptLimit.count} + 1 end`,
        resetAt: sql`case when ${expired} then ${resetAt} else ${attemptLimit.resetAt} end`,
      },
    })
    .returning({ count: attemptLimit.count });
  return row.count <= max;
}

/** Drops finished windows (the nightly purge calls this). */
export async function clearOldAttempts(db: Db, now: Date) {
  await db.delete(attemptLimit).where(lt(attemptLimit.resetAt, now));
}
