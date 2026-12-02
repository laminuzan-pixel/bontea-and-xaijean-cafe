import { expect, it } from "vitest";
import { envProblems, REQUIRED_ENV } from "./env";

const complete = Object.fromEntries(REQUIRED_ENV.map((k) => [k, "x".repeat(40)]));

it("names missing settings, a short session secret and leftover seed credentials — never their values", () => {
  expect(envProblems(complete)).toEqual([]);
  expect(envProblems({ ...complete, CRON_SECRET: " ", SESSION_SECRET: "short", OWNER_SEED_PASSWORD: "hunter2" })).toEqual([
    "CRON_SECRET is not set",
    "SESSION_SECRET is shorter than 32 characters",
    "OWNER_SEED_PASSWORD should be removed after seeding",
  ]);
});
