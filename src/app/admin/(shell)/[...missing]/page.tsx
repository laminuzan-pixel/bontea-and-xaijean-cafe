import { notFound } from "next/navigation";

// Any other /admin/... link: the Admin's own not-found, inside the frame (after the Owner sign-in check).
export default function Missing() {
  notFound();
}
