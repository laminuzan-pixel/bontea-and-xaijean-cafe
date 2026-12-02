"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { strings } from "@/lib/strings";
import { reportClientError } from "./ClientErrors";

/** Error boundary screen (Kiosk, Staff app, Admin). A full reload retries server data too; the Kiosk cart lives on the phone, so it survives. */
export function ErrorView({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => (console.error(error), reportClientError(error)), [error]);
  const path = usePathname();
  const home = path.startsWith("/admin") ? "/admin" : path.startsWith("/staff") ? "/staff" : "/"; // back to the start of this app
  return (
    <main className="page" role="alert">
      <h1>{strings.errorTitle}</h1>
      <p className="muted">{strings.errorBody}</p>
      <div className="row">
        <button type="button" className="btn" onClick={() => window.location.reload()}>
          {strings.tryAgain}
        </button>
        <a className="btn btn-quiet" href={home}>
          {strings.goHome}
        </a>
      </div>
    </main>
  );
}
