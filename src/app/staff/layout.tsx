import type { Metadata } from "next";

// Never in search results, even if a link leaks (robots.txt also asks crawlers to stay out).
// The manifest lets a counter tablet "Add to Home screen" and open the Staff app full screen.
export const metadata: Metadata = { robots: { index: false, follow: false }, manifest: "/staff.webmanifest" };

export default function NoIndex({ children }: { children: React.ReactNode }) {
  return children;
}
