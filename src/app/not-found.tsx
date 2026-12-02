import { connection } from "next/server";
import { strings } from "@/lib/strings";
import { CustomerNotice } from "./CustomerNotice";
import { kioskHeaderAction } from "./kiosk-actions";

export default async function NotFound() {
  await connection(); // per request, so the open status is current
  return (
    <CustomerNotice
      kind="missing"
      title={strings.notFound}
      body={strings.notFoundBody}
      header={await kioskHeaderAction()}
      actions={
        <a className="bt-btn bt-btn-primary bt-btn-kiosk" href="/">
          {strings.backToMenu}
        </a>
      }
    />
  );
}
