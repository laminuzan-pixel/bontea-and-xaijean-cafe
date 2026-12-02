import { strings } from "@/lib/strings";
import { StaffMessage } from "../../StaffMessage";

export default function SlipNotFound() {
  return <StaffMessage title={strings.notFound} body={strings.staff.slip.notFoundBody} />;
}
