import "server-only";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { menuChanged } from "@/lib/shop";
import { UserError } from "@/lib/errors";

/**
 * Owner check, run the menu edit, refresh the Admin and the cached menu (Kiosk, POS). Success goes to `next(result)` (default `backTo`, which also clears
 * any old ?error); a UserError goes back to `backTo?error=<code>`.
 */
export async function ownerEdit<T>(
  backTo: string,
  fn: () => Promise<T>,
  next: (result: T) => string = () => backTo,
): Promise<never> {
  await requireOwner();
  let result: T;
  try {
    result = await fn();
  } catch (e) {
    if (e instanceof UserError) redirect(`${backTo}?error=${e.code}`);
    throw e;
  }
  menuChanged();
  revalidatePath("/admin", "layout");
  redirect(next(result));
}
