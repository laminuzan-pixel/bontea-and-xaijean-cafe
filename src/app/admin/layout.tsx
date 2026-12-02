import type { Metadata } from "next";

// Never in search results, even if a link leaks (robots.txt also asks crawlers to stay out).
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function NoIndex({ children }: { children: React.ReactNode }) {
  return children;
}
