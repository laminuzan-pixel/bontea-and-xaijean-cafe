import { requireStaff } from "@/lib/auth";
import { menuOnce, shopOnce } from "@/lib/shop";
import { objectStorage } from "@/storage/s3";
import { Pos } from "./Pos";

// Take order: the POS.
export default async function TakeOrder() {
  await requireStaff();
  const [menu, shop] = await Promise.all([menuOnce(), shopOnce()]);
  const url = (key: string | null) => (key ? objectStorage.publicUrl(key) : null);
  return (
    <Pos
      vatRegistered={shop.vatRegistered}
      categories={menu.categories.map((c) => ({ ...c, drinks: c.drinks.map((d) => ({ ...d, photoUrl: url(d.photoKey) })) }))}
    />
  );
}
