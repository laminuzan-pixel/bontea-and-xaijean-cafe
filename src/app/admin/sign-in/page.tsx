import { db } from "@/db/client";
import { strings } from "@/lib/strings";
import { getShop } from "@/modules/shop";
import { SignInForm } from "./SignInForm";
import "../../bontea-kiosk.css";
import "../admin.css";
import "../admin-screens.css";
import "../shell.css";

const t = strings.admin;

/** Owner sign-in (canvas AdminSignIn): the brand band, then the form on a light sheet. */
export default async function OwnerSignIn({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [{ error }, shop] = await Promise.all([searchParams, getShop(db)]);
  return (
    <div className="k-root ad ad-c ad-signin">
      <div className="k-cq">
        <div className="ad-si">
          <section className="ad-si-band" aria-hidden="true">
            <img className="ad-si-logo" src="/logo.png" alt="" width={96} height={96} />
            <span className="ad-si-name">
              <strong>{shop.name}</strong>
              <span>{t.signInPage.admin}</span>
            </span>
            <svg className="ad-si-ill" viewBox="0 0 240 170" aria-hidden="true">
              <circle cx="120" cy="92" r="72" fill="#ffffff" opacity=".6" />
              <path d="M30 150h180" stroke="#17331f" strokeWidth="3" strokeLinecap="round" />
              <rect x="44" y="96" width="16" height="54" rx="4" fill="#99c128" />
              <rect x="68" y="76" width="16" height="74" rx="4" fill="#99c128" />
              <rect x="92" y="58" width="16" height="92" rx="4" fill="#1c723f" />
              <path d="M134 74h52l-6 72a4 4 0 0 1-4 4h-32a4 4 0 0 1-4-4Z" fill="#ffffff" stroke="#17331f" strokeWidth="3" strokeLinejoin="round" />
              <path d="M137 110h46l-3 36a3 3 0 0 1-3 3h-34a3 3 0 0 1-3-3Z" fill="#f0e3cf" />
              <path d="M128 74h64" stroke="#17331f" strokeWidth="3" strokeLinecap="round" />
              <path d="M164 74l10-32" stroke="#1c723f" strokeWidth="5" strokeLinecap="round" />
              <circle cx="150" cy="140" r="5" fill="#17331f" />
              <circle cx="163" cy="133" r="5" fill="#17331f" />
              <circle cx="170" cy="143" r="5" fill="#17331f" />
            </svg>
          </section>
          <main className="ad-si-sheet">
            <SignInForm shopName={shop.name} error={error} />
          </main>
        </div>
      </div>
    </div>
  );
}
