import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db/client";
import { COOKIE } from "@/lib/session";
import { strings } from "@/lib/strings";
import { getShop } from "@/modules/shop";
import { GateStop, StaffGate } from "../StaffFrame";
import { PinForm } from "./PinForm";

const t = strings.staff;

export default async function StaffSignIn({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const jar = await cookies();
  if (!jar.has(COOKIE.device)) redirect("/staff/activate");
  const [{ error }, shop] = await Promise.all([searchParams, getShop(db)]);
  const switched = jar.get(COOKIE.switched)?.value;
  return (
    <StaffGate shopName={shop.name}>
      {error === "locked" ? (
        <GateStop
          art={<LockedArt />}
          title={t.lockedTitle}
          body={t.locked}
          action={
            <a className="bt-btn bt-btn-secondary bt-btn-kiosk" href="/staff/sign-in">
              {strings.tryAgain}
            </a>
          }
        />
      ) : error === "device" ? (
        <GateStop
          art={<NoDeviceArt />}
          title={t.notADevice}
          body={t.activateHelp}
          action={
            <a className="bt-btn bt-btn-primary bt-btn-kiosk" href="/staff/activate">
              {t.activateTitle}
            </a>
          }
        />
      ) : (
        <PinForm subtitle={switched ? t.switching(switched) : t.signInHelp} wrong={error === "pin"} attempt={crypto.randomUUID()} />
      )}
    </StaffGate>
  );
}

const LockedArt = () => (
  <svg className="sx-ill" viewBox="0 0 160 120" aria-hidden="true">
    <circle cx="80" cy="62" r="56" fill="#fff0cc" />
    <path d="M62 56V42a18 18 0 0 1 36 0v14" fill="none" stroke="#17331f" strokeWidth="4" strokeLinecap="round" />
    <rect x="50" y="54" width="60" height="50" rx="10" fill="#ffffff" stroke="#17331f" strokeWidth="3" />
    <circle cx="80" cy="79" r="14" fill="none" stroke="#8a5300" strokeWidth="3" />
    <path d="M80 71v8l6 4" fill="none" stroke="#8a5300" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const NoDeviceArt = () => (
  <svg className="sx-ill" viewBox="0 0 160 120" aria-hidden="true">
    <circle cx="80" cy="62" r="56" fill="#fde8e6" />
    <rect x="36" y="24" width="88" height="70" rx="10" fill="#ffffff" stroke="#17331f" strokeWidth="3" />
    <path d="M64 108h32 M80 94v14" fill="none" stroke="#17331f" strokeWidth="3" strokeLinecap="round" />
    <path d="M66 45l28 28 M94 45 66 73" fill="none" stroke="#b3261e" strokeWidth="5" strokeLinecap="round" />
  </svg>
);
