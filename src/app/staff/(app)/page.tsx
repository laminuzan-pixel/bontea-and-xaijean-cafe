import { db } from "@/db/client";
import { requireStaff } from "@/lib/auth";
import { readMenu } from "@/modules/menu";
import { getShop } from "@/modules/shop";
import { objectStorage } from "@/storage/s3";
import { Pos } from "./Pos";

// Take order: the POS.
export default async function TakeOrder() {
  await requireStaff();
  const [menu, shop] = await Promise.all([readMenu(db), getShop(db)]);
  const url = (key: string | null) => (key ? objectStorage.publicUrl(key) : null);
  return (
    <Pos
      vatRegistered={shop.vatRegistered}
      categories={menu.categories.map((c) => ({ ...c, drinks: c.drinks.map((d) => ({ ...d, photoUrl: url(d.photoKey) })) }))}
    />
  );
}
