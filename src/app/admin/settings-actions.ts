"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db/client";
import { requireOwner } from "@/lib/auth";
import { shopChanged } from "@/lib/shop";
import { attempt, type ErrorCode } from "@/lib/errors";
import { parsePeso } from "@/lib/money";
import * as access from "@/modules/access";
import * as shop from "@/modules/shop";
import { objectStorage } from "@/storage/s3";

const text = (form: FormData, key: string) => String(form.get(key) ?? "");
const peso = (form: FormData, key: string) => parsePeso(text(form, key));
const refresh = () => {
  shopChanged(); // the Kiosk and share previews read a cached copy
  revalidatePath("/admin", "layout");
};

/** These are called from client components: a UserError comes back as its code, and the Admin refreshes on success. */
async function owned(fn: () => Promise<unknown>) {
  await requireOwner();
  return attempt(async () => {
    await fn();
    refresh();
  });
}

// Delivery Areas (a blank fee is an error, a blank minimum means none). `n` is "" for a new one, "-<id>" on the Settings form.
const zone = (form: FormData, n = "") => ({ name: text(form, `name${n}`), fee: peso(form, `fee${n}`) ?? NaN, minimum: peso(form, `minimum${n}`) });

/**
 * The Settings page's one Save bar: writes only the sections the Owner changed (details, hours, area-<id>), in page order.
 * The first error stops it and says which section it came from; sections before it stay saved, and saving again is harmless.
 */
export async function saveSettingsAction(changed: string[], form: FormData): Promise<{ ok: true } | { ok: false; error: ErrorCode; section: string }> {
  await requireOwner();
  const steps: [string, () => Promise<unknown>][] = [];
  if (changed.includes("details"))
    steps.push(["details", async () => {
      await shop.updateShopDetails(db, { name: text(form, "name"), address: text(form, "address") });
      await shop.setVatRegistered(db, form.get("vat") === "on");
    }]);
  if (changed.includes("hours")) {
    const week = Array.from({ length: 7 }, (_, d) =>
      form.get(`open-${d}`) === "on" ? { opens: text(form, `opens-${d}`), closes: text(form, `closes-${d}`) } : null,
    );
    steps.push(["hours", () => shop.setOpeningHours(db, week)]);
  }
  for (const section of changed) {
    const id = Number(/^area-(\d+)$/.exec(section)?.[1]);
    if (id)
      steps.push([section, async () => {
        await shop.updateDeliveryZone(db, id, zone(form, `-${id}`));
        await shop.setDeliveryZoneActive(db, id, form.get(`active-${id}`) === "on");
      }]);
  }
  for (const [section, run] of steps) {
    const r = await attempt(run);
    if (!r.ok) {
      refresh();
      return { ok: false, error: r.error, section };
    }
  }
  refresh();
  return { ok: true };
}

export async function createDeliveryZoneAction(form: FormData) {
  return owned(() => shop.createDeliveryZone(db, zone(form)));
}

// Payment QR codes
export async function paymentQrUploadAction(contentType: string) {
  await requireOwner();
  return shop.paymentQrUpload(objectStorage, contentType);
}
// A UserError rejects here and the component shows the upload failure.
export async function addPaymentQrAction(label: string, imageKey: string) {
  await requireOwner();
  await shop.addPaymentQr(db, { label, imageKey });
  refresh();
}
export async function removePaymentQrAction(id: number) {
  return owned(() => shop.removePaymentQr(db, objectStorage, id));
}

// Staff
export async function addStaffAction(form: FormData) {
  return owned(() => access.addStaff(db, { name: text(form, "name"), pin: text(form, "pin") }));
}
export async function resetStaffPinAction(id: number, form: FormData) {
  return owned(() => access.resetStaffPin(db, id, text(form, "pin")));
}
export async function deactivateStaffAction(id: number) {
  return owned(() => access.deactivateStaff(db, id, new Date()));
}
export async function reactivateStaffAction(id: number, form: FormData) {
  return owned(() => access.reactivateStaff(db, id, text(form, "pin")));
}

// Shop devices
export async function deactivateDeviceAction(id: number) {
  return owned(() => access.deactivateDevice(db, id, new Date()));
}
