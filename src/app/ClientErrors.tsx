"use client";
import { useEffect } from "react";

/** Sends a browser-side crash to the alert webhook. Server errors (they carry a digest) are already alerted there. */
export function reportClientError(error: unknown) {
  if (error && typeof error === "object" && "digest" in error) return;
  const message = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  const body = JSON.stringify({ message, path: window.location.pathname });
  void fetch("/api/client-error", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => {});
}

/** Catches errors outside React's error boundaries too (event handlers, promises). */
export function ClientErrors() {
  useEffect(() => {
    const onError = (e: ErrorEvent) => reportClientError(e.error ?? e.message);
    const onRejection = (e: PromiseRejectionEvent) => reportClientError(e.reason);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}
