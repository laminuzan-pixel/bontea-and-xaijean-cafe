import { shopOnce } from "@/lib/shop";
import { StaffGate } from "../StaffFrame";
import { CodeForm } from "./CodeForm";

export default async function ActivateDevice({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const [{ error }, shop] = await Promise.all([searchParams, shopOnce()]);
  return (
    <StaffGate shopName={shop.name}>
      <CodeForm error={error} attempt={crypto.randomUUID()} />
    </StaffGate>
  );
}
