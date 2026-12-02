import type { Metadata } from "next";
import { DM_Sans, Outfit } from "next/font/google";
import { strings } from "@/lib/strings";
import { ClientErrors } from "./ClientErrors";
import "./globals.css";

// BonTea type: Outfit for headings, prices and order numbers; DM Sans for everything else.
const outfit = Outfit({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-outfit" });
const dmSans = DM_Sans({ subsets: ["latin"], variable: "--font-dm-sans" });

export const metadata: Metadata = {
  title: strings.shopName,
  // Share previews need absolute URLs. On Vercel, Next falls back to the production domain; SITE_URL overrides it.
  metadataBase: process.env.SITE_URL && URL.canParse(process.env.SITE_URL) ? new URL(process.env.SITE_URL) : undefined,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${outfit.variable} ${dmSans.variable}`}>
      <body>
        {children}
        <ClientErrors />
      </body>
    </html>
  );
}
