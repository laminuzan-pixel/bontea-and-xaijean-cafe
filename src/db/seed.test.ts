import { expect, it } from "vitest";
import { testDb } from "../../test/harness";
import { seed } from "./seed";
import * as s from "./schema";
import { signInOwner } from "@/modules/access";

it("seeds a usable shop once and is a no-op the second time", async () => {
  const db = await testDb();
  expect(await seed(db, { email: "Owner@Example.com", password: "pw" })).toBe(true);
  expect(await signInOwner(db, "owner@example.com", "pw", new Date())).toEqual(expect.any(String));
  expect(await seed(db, { email: "owner@example.com", password: "pw" })).toBe(false);

  expect(await db.$count(s.branch)).toBe(1);
  expect(await db.$count(s.owner)).toBe(1);
  expect(await db.$count(s.drink)).toBe(5);
  expect(await db.$count(s.drinkSizePrice)).toBe(10);
  expect(await db.$count(s.deliveryZone)).toBe(3);
  expect(await db.$count(s.openingHours)).toBe(7);
});
