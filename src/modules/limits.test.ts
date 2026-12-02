import { beforeEach, expect, it } from "vitest";
import { testDb } from "../../test/harness";
import type { Db } from "@/db";
import { attemptLimit } from "@/db/schema";
import { allowAttempt, clearOldAttempts } from "./limits";

let db: Db;
beforeEach(async () => {
  db = await testDb();
});

const limit = { max: 2, windowMs: 60_000 };
const t0 = new Date("2026-11-28T10:00:00Z");
const later = (ms: number) => new Date(t0.getTime() + ms);

it("allows up to max tries per window, per key, and starts over when the window ends", async () => {
  expect(await allowAttempt(db, "a", limit, t0)).toBe(true);
  expect(await allowAttempt(db, "a", limit, later(1_000))).toBe(true);
  expect(await allowAttempt(db, "a", limit, later(2_000))).toBe(false);
  expect(await allowAttempt(db, "b", limit, later(2_000))).toBe(true); // other keys aren't affected
  expect(await allowAttempt(db, "a", limit, later(60_000))).toBe(true); // new window
});

it("clears finished windows only", async () => {
  await allowAttempt(db, "old", limit, t0);
  await allowAttempt(db, "new", limit, later(50_000));
  await clearOldAttempts(db, later(61_000));
  expect((await db.select().from(attemptLimit)).map((r) => r.key)).toEqual(["new"]);
});
