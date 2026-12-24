"use client";
import { useEffect, useRef, useState } from "react";

const FAILS_BEFORE_OFFLINE = 2; // one blip isn't worth a banner
const MAX_WAIT_MS = 24 * 60 * 60_000; // browser timers can't wait past ~24 days; a closed day checks once a day

/**
 * For a shop tablet's poll: every `ms`, except while the shop is closed by Opening hours: then not at all until just
 * after opening, so Neon's compute can sleep overnight (ADR 0001). `untilOpenMs`: see msUntilOpening.
 */
export const whileOpen = (ms: number, untilOpenMs: number | null) => (untilOpenMs === null ? ms : Math.min(MAX_WAIT_MS, untilOpenMs + 1_000));

/**
 * The one place live updates live (ADR 0001): runs `poll` every `ms` while `active` and the tab is visible,
 * and once more when the tab comes back. A slow poll is never overlapped. Swap this for a push service later.
 * Returns false once polls keep failing (show "reconnecting"), true again after the next success.
 */
export function usePolling(poll: () => Promise<unknown>, ms: number, active: boolean): boolean {
  const latest = useRef(poll);
  const [online, setOnline] = useState(true);
  useEffect(() => {
    latest.current = poll;
  });
  useEffect(() => {
    if (!active) return;
    let busy = false;
    let fails = 0;
    const run = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        await latest.current();
        fails = 0;
        setOnline(true);
      } catch (e) {
        console.error("Poll failed", e); // try again next tick
        if (++fails >= FAILS_BEFORE_OFFLINE) setOnline(false);
      } finally {
        busy = false;
      }
    };
    const id = setInterval(run, ms);
    document.addEventListener("visibilitychange", run);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", run);
    };
  }, [ms, active]);
  return online;
}
