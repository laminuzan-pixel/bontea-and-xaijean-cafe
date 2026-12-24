import { db } from "@/db/client";
import { requireOwner } from "@/lib/auth";
import { strings } from "@/lib/strings";
import { listDevices } from "@/modules/access";
import { ActivationCodeForm } from "./ActivationCodeForm";
import { DeviceCard } from "./DeviceCard";

const t = strings.admin;
const d = t.devicesPage;
const date = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" });

export default async function ShopDevices() {
  await requireOwner();
  const devices = await listDevices(db);
  const now = new Date();

  return (
    <div className="ad-form-page">
      <div className="ad-head">
        <div className="ad-head-txt">
          <h1 className="ad-title">{t.devicesTitle}</h1>
          <p className="ad-sub">{d.help}</p>
        </div>
      </div>
      <div className="ad-two">
        <div className="ad-people-list">
          {devices.length === 0 && <p className="ad-help ad-help-flush">{d.none}</p>}
          {devices.map((x) => (
            <DeviceCard
              key={x.id}
              id={x.id}
              label={x.label}
              active={x.active}
              // No unlock in the app: a lock clears by itself after five minutes.
              locked={x.active && !!x.lockedUntil && x.lockedUntil > now}
              sub={[x.kiosk && strings.channels.kiosk_tablet, x.active ? d.activated(date.format(x.activatedAt)) : d.offSub].filter(Boolean).join(" · ")}
            />
          ))}
        </div>
        <ActivationCodeForm />
      </div>
    </div>
  );
}
