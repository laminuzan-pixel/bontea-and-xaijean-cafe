import { db } from "@/db/client";
import { getShop } from "@/modules/shop";
import { StaffGate } from "../StaffFrame";
import { CodeForm } from "./CodeForm";

export default async function ActivateDevice({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [{ error }, shop] = await Promise.all([searchParams, getShop(db)]);
  return (
    <StaffGate shopName={shop.name}>
      <CodeForm error={error} attempt={crypto.randomUUID()} />
    </StaffGate>
  );
}
