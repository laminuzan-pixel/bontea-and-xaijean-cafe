import { expect, it } from "vitest";
import { isLocal, kioskUrl } from "./kioskUrl";

it("points the QR code at SITE_URL, else at the address the Admin is open on", () => {
  expect(kioskUrl("https://order.example.com/some/path", "x.vercel.app", "https")).toBe("https://order.example.com/");
  expect(kioskUrl("not a url", "milktea.vercel.app", "https")).toBe("https://milktea.vercel.app/");
  expect(kioskUrl(undefined, "localhost:3000", "http")).toBe("http://localhost:3000/");
  expect(kioskUrl(undefined, null, null)).toBeNull();
  expect(isLocal("http://localhost:3000/")).toBe(true);
  expect(isLocal("https://order.example.com/")).toBe(false);
});
