import { formatPeso } from "@/lib/money";
import { isPhMobile } from "@/lib/phone";
import { strings } from "@/lib/strings";

const h = strings.kiosk.hint;

export type CheckoutState = {
  lineCount: number;
  anyUnavailable: boolean;
  name: string;
  delivery: boolean;
  zone: { minimum: number | null } | null;
  address: string;
  phone: string;
  subtotal: number;
  total: number;
  qr: boolean;
  /** The total the uploaded Payment proof was sent for, if one is uploaded. */
  proofTotal: number | null;
  uploading?: boolean;
};

/** What's missing on each of the four steps (cart, Pickup or Delivery, details, payment), or null when the step is complete. */
export function stepProblems(s: CheckoutState): (string | null)[] {
  return [
    s.lineCount === 0 ? h.empty : s.anyUnavailable ? h.unavailable : null,
    s.delivery && !s.zone
      ? h.zone
      : s.delivery && s.zone?.minimum != null && s.subtotal < s.zone.minimum
        ? h.belowMinimum(formatPeso(s.zone.minimum))
        : null,
    !s.name.trim()
      ? h.name
      : s.delivery && (!s.address.trim() || !s.phone.trim())
        ? h.details
        : s.delivery && !isPhMobile(s.phone)
          ? h.phone
          : null,
    !s.qr ? null : s.uploading ? h.uploading : s.proofTotal === null ? h.proof : s.proofTotal !== s.total ? h.proofStale : null,
  ];
}

/** What the Place order button says is missing (story 22), first problem first; the server re-checks everything. */
export function checkoutHint(s: CheckoutState): { canPlace: boolean; hint: string } {
  const missing = stepProblems(s).find(Boolean);
  return missing ? { canPlace: false, hint: missing } : { canPlace: true, hint: s.qr ? h.qrOk : h.cashOk };
}
