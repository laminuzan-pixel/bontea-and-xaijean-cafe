import type { MetadataRoute } from "next";

// Only the Kiosk menu is for search engines. Staff app, Admin, order pages (private links) and APIs stay out.
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/staff", "/order/", "/orders", "/api/"] } };
}
