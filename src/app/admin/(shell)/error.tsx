"use client";
import { useEffect } from "react";
import { strings } from "@/lib/strings";

/** Inside the Admin frame: the nav stays, so the Owner can move on without the broken page. Try again reloads, server data too. */
export default function AdminError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="ad-stop" role="alert">
      <svg className="ad-stop-ill" viewBox="0 0 160 120" aria-hidden="true">
        <circle cx="80" cy="62" r="56" fill="#fde8e6" />
        <path d="M56 40h48l-6 58a4 4 0 0 1-4 4H66a4 4 0 0 1-4-4Z" fill="#ffffff" stroke="#17331f" strokeWidth="3" strokeLinejoin="round" />
        <path d="M50 40h60" stroke="#17331f" strokeWidth="3" strokeLinecap="round" />
        <path d="M72 62l16 16 M88 62 72 78" stroke="#b3261e" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <h1 className="ad-title">{strings.errorTitle}</h1>
      <p className="ad-sub">{strings.admin.stop.errorBody}</p>
      <button type="button" className="bt-btn bt-btn-primary" onClick={() => window.location.reload()}>
        {strings.tryAgain}
      </button>
    </div>
  );
}
