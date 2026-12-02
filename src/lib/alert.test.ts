import { afterEach, expect, it, vi } from "vitest";
import { alert, describeError, safePath } from "./alert";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it("posts to the webhook, at most once per 10 minutes for the same alert", async () => {
  vi.stubEnv("ALERT_WEBHOOK_URL", "https://hooks.example.test/x");
  const fetch = vi.fn().mockResolvedValue(new Response("ok"));
  vi.stubGlobal("fetch", fetch);
  vi.spyOn(console, "error").mockImplementation(() => {});

  await alert("Auto-cancel failed", { now: 0 });
  await alert("Auto-cancel failed", { now: 60_000 });
  await alert("Purge failed", { now: 60_000 });
  await alert("Auto-cancel failed", { now: 11 * 60_000 });
  expect(fetch).toHaveBeenCalledTimes(3);
  await alert("Error [digest 1]", { key: "GET /staff/board", now: 20 * 60_000 });
  await alert("Error [digest 2]", { key: "GET /staff/board", now: 20 * 60_000 + 3_000 }); // same failure, new digest
  expect(fetch).toHaveBeenCalledTimes(4);
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ text: "Auto-cancel failed", content: "Auto-cancel failed" });
});

it("never sends query parameters or private order links", () => {
  const e = new Error('Failed query: insert into "order" ("phone") values ($1)\nparams: 09171234567');
  expect(describeError(e)).toBe('Error: Failed query: insert into "order" ("phone") values ($1)');
  const cause = Object.assign(new Error("Key (phone)=(0917) already exists"), { code: "23505" });
  expect(describeError(new Error("Failed query: select 1", { cause }))).toBe("Error: Failed query: select 1 [cause: 23505]");
  expect(safePath("/order/abc123XYZ?x=1")).toBe("/order/…");
  expect(safePath("/admin/orders?status=new")).toBe("/admin/orders");
});
