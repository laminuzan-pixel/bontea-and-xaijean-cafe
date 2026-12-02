import { beforeEach, expect, it } from "vitest";
import { testDb } from "../../../test/harness";
import type { Db } from "@/db";
import { branch } from "@/db/schema";
import { nextOrderNumber } from "./orderNumber";

let db: Db;
let branchId: number;

beforeEach(async () => {
  db = await testDb();
  [{ id: branchId }] = await db.insert(branch).values({ name: "Main" }).returning({ id: branch.id });
});

it("counts up within a Manila day and restarts at 1 the next day", async () => {
  expect(await nextOrderNumber(db, branchId, "2026-11-14")).toBe(1);
  expect(await nextOrderNumber(db, branchId, "2026-11-14")).toBe(2);
  expect(await nextOrderNumber(db, branchId, "2026-11-15")).toBe(1);
});

it("never hands the same number to concurrent transactions", async () => {
  const numbers = await Promise.all(
    Array.from({ length: 10 }, () => db.transaction((tx) => nextOrderNumber(tx, branchId, "2026-11-14"))),
  );
  expect(new Set(numbers).size).toBe(10);
});
