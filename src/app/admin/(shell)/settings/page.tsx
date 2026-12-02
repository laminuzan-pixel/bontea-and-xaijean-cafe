import { db } from "@/db/client";
import { requireOwner } from "@/lib/auth";
import { getShop } from "@/modules/shop";
import { objectStorage } from "@/storage/s3";
import { SettingsForm } from "./SettingsForm";

export default async function Settings() {
  await requireOwner();
  const shop = await getShop(db);
  return (
    <SettingsForm
      shop={{
        name: shop.name,
        address: shop.address,
        vatRegistered: shop.vatRegistered,
        hours: shop.hours,
        zones: shop.deliveryZones,
        qrs: shop.paymentQrs.map((q) => ({ id: q.id, label: q.label, url: objectStorage.publicUrl(q.imageKey) })),
      }}
    />
  );
}
