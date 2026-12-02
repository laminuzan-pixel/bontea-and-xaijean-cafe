import { desc, eq } from "drizzle-orm";
import { db } from "@/db/client";
import { shift, shopDevice } from "@/db/schema";
import { requireOwner } from "@/lib/auth";
import { strings } from "@/lib/strings";
import { listStaff } from "@/modules/access";
import { AddStaff, PersonCard } from "./StaffCards";

const p = strings.admin.staffPage;
const day = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeZone: "Asia/Manila" });
const time = new Intl.DateTimeFormat("en-PH", { timeStyle: "short", timeZone: "Asia/Manila" });

export default async function StaffPage() {
  await requireOwner();
  const now = new Date();
  const [staff, lastShifts] = await Promise.all([
    listStaff(db),
    // Each Staff member's latest Shift, for the line under their name.
    db
      .selectDistinctOn([shift.staffId], { staffId: shift.staffId, startedAt: shift.startedAt, endedAt: shift.endedAt, device: shopDevice.label })
      .from(shift)
      .innerJoin(shopDevice, eq(shift.deviceId, shopDevice.id))
      .orderBy(shift.staffId, desc(shift.startedAt)),
  ]);
  const when = (d: Date) => (day.format(d) === day.format(now) ? time.format(d) : day.format(d));
  const people = staff.map((s) => {
    const last = lastShifts.find((x) => x.staffId === s.id);
    const onShift = s.active && !!last && !last.endedAt;
    const sub = !last ? p.noShifts : last.endedAt ? p.lastShift(when(last.endedAt)) : p.onShiftSince(last.device, when(last.startedAt));
    return { ...s, onShift, sub };
  });

  return (
    <div className="ad-form-page">
      <div className="ad-head">
        <div className="ad-head-txt">
          <h1 className="ad-title">{p.title}</h1>
          <p className="ad-sub">{p.help}</p>
        </div>
      </div>
      <div className="ad-two">
        <div className="ad-people-list">
          {people.length === 0 && <p className="ad-help ad-help-flush">{p.none}</p>}
          {people.map((x) => (
            <PersonCard key={x.id} person={x} />
          ))}
        </div>
        <AddStaff />
      </div>
    </div>
  );
}
