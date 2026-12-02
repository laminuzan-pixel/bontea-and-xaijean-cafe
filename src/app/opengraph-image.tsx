import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { db } from "@/db/client";
import { strings } from "@/lib/strings";
import { getShop } from "@/modules/shop";

// The Kiosk's share image (link and QR previews in Messenger etc.): the Shared canvas's link preview, in BonTea colours.
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = strings.kiosk.shareTagline;
export const dynamic = "force-dynamic"; // the shop name lives in the database

const k = strings.kiosk;
// Literal paths so Vercel bundles the files with the function (public/ is not).
const dataUrl = async (file: Promise<Buffer>) => `data:image/png;base64,${(await file).toString("base64")}`;

/** A Google Font cut down to `text`, as TrueType (what next/og reads). Null when offline: the image then falls back to the default font. */
async function googleFont(family: string, weight: number, text: string) {
  try {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family.replaceAll(" ", "+")}:wght@${weight}&text=${encodeURIComponent(text)}`)).text();
    const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
    return src ? { name: family, data: await (await fetch(src)).arrayBuffer(), weight: weight as 400 | 600 | 700, style: "normal" as const } : null;
  } catch {
    return null;
  }
}

export default async function ShareImage() {
  const { name, address, deliveryZones } = await getShop(db);
  const [head1, head2] = k.shareTagline.split(/(?<=\.) /);
  const chips = [deliveryZones.some((z) => z.active) ? k.pickupOrDeliveryChip : k.pickupChip, k.payChip];
  const allText = [name, address, k.shareTagline, ...chips].join("");
  const [logo, matcha, brownSugar, strawberry, ...fonts] = await Promise.all([
    dataUrl(readFile(join(process.cwd(), "assets/og/logo.png"))),
    dataUrl(readFile(join(process.cwd(), "assets/og/matcha.png"))),
    dataUrl(readFile(join(process.cwd(), "assets/og/brown-sugar.png"))),
    dataUrl(readFile(join(process.cwd(), "assets/og/strawberry.png"))),
    googleFont("Outfit", 600, allText),
    googleFont("Outfit", 700, allText),
    googleFont("DM Sans", 400, allText),
    googleFont("DM Sans", 600, allText),
  ]);
  const display = { fontFamily: "Outfit" };
  const cup = (src: string, left: number, top: number, d: number, w: number, h: number, bg: string) => (
    <div style={{ position: "absolute", left, top, width: d, height: d, borderRadius: d, background: bg, display: "flex", alignItems: "flex-end", justifyContent: "center" }}>
      <img src={src} width={w} height={h} style={{ objectFit: "contain", marginBottom: 10 }} alt="" />
    </div>
  );
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#fafaf5", color: "#17331f", fontFamily: "DM Sans" }}>
        <div style={{ width: 640, display: "flex", flexDirection: "column", justifyContent: "center", gap: 28, paddingLeft: 80 }}>
          <div style={{ ...display, display: "flex", alignItems: "center", gap: 20, fontWeight: 600, fontSize: 34 }}>
            <img src={logo} width={88} height={88} alt="" />
            <span>{name}</span>
          </div>
          <div style={{ ...display, display: "flex", flexDirection: "column", fontWeight: 700, fontSize: 72, lineHeight: "78px", letterSpacing: "-0.02em" }}>
            <span>{head1}</span>
            <span style={{ color: "#1c723f" }}>{head2}</span>
          </div>
          <div style={{ display: "flex", gap: 14 }}>
            {chips.map((c) => (
              <span key={c} style={{ padding: "12px 22px", borderRadius: 999, background: "#e5f0e3", color: "#104a28", fontSize: 24, fontWeight: 600 }}>
                {c}
              </span>
            ))}
          </div>
          {address && (
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 26, color: "#51634f" }}>
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#51634f" strokeWidth="2">
                <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11Z M12 12.5a2.5 2.5 0 1 0 0-5a2.5 2.5 0 1 0 0 5Z" />
              </svg>
              {address}
            </div>
          )}
        </div>
        <div style={{ position: "relative", flex: 1, display: "flex" }}>
          <div style={{ position: "absolute", left: 40, top: 60, width: 560, height: 560, borderRadius: 560, background: "#e5f0e3" }} />
          {cup(matcha, 60, 250, 200, 170, 250, "#ddebc8")}
          {cup(brownSugar, 210, 150, 250, 210, 310, "#f0e3cf")}
          {cup(strawberry, 380, 290, 180, 150, 230, "#f9dee1")}
          <svg style={{ position: "absolute", right: 36, top: 40, transform: "rotate(18deg)" }} width="96" height="96" viewBox="0 0 64 64">
            <path d="M8 56C8 30 24 10 58 8c2 30-16 48-50 48Z" fill="#99c128" />
            <path d="M12 52C24 40 34 30 46 20" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
          </svg>
        </div>
      </div>
    ),
    { ...size, fonts: fonts.filter((f) => f !== null) },
  );
}
