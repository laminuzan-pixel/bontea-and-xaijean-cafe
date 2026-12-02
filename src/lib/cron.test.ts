import { expect, it } from "vitest";
import { cronAuthorized } from "./cron";

it("lets in only the configured cron secret, and nothing when none is set", () => {
  expect(cronAuthorized("Bearer s3cret", "s3cret")).toBe(true);
  expect(cronAuthorized("Bearer wrong!", "s3cret")).toBe(false);
  expect(cronAuthorized("s3cret", "s3cret")).toBe(false);
  expect(cronAuthorized(null, "s3cret")).toBe(false);
  expect(cronAuthorized("Bearer ", "")).toBe(false);
  expect(cronAuthorized("Bearer undefined", undefined)).toBe(false);
});
