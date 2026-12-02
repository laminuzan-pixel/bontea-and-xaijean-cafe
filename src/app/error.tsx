"use client";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ErrorView } from "@/app/ErrorView";
import { strings } from "@/lib/strings";
import { reportClientError } from "./ClientErrors";
import { CustomerNotice } from "./CustomerNotice";
import { kioskHeaderAction } from "./kiosk-actions";

type ErrorProps = { error: Error & { digest?: string } };

// Staff pages have their own boundaries (staff/error.tsx); Admin pages outside theirs (sign-in) keep the plain ErrorView.
export default function RootError({ error }: ErrorProps) {
  const path = usePathname();
  return path.startsWith("/staff") || path.startsWith("/admin") ? <ErrorView error={error} /> : <CustomerError error={error} />;
}

/** The Customer's Something went wrong. Try again reloads; the cart lives on the phone, so it survives. */
function CustomerError({ error }: ErrorProps) {
  useEffect(() => (console.error(error), reportClientError(error)), [error]);
  const [retrying, setRetrying] = useState(false);
  const [header, setHeader] = useState<Awaited<ReturnType<typeof kioskHeaderAction>>>();
  useEffect(() => {
    kioskHeaderAction().then(setHeader, () => {}); // logo only if this fails too
  }, []);
  return (
    <CustomerNotice
      kind="error"
      header={header}
      title={strings.errorTitle}
      body={strings.errorBodyKiosk}
      actions={
        <>
          <button
            type="button"
            className="bt-btn bt-btn-primary bt-btn-kiosk"
            disabled={retrying}
            onClick={() => {
              setRetrying(true);
              window.location.reload();
            }}
          >
            {retrying ? strings.tryingAgain : strings.tryAgain}
          </button>
          <a className="bt-btn bt-btn-secondary bt-btn-kiosk" href="/">
            {strings.backToMenu}
          </a>
        </>
      }
    />
  );
}
