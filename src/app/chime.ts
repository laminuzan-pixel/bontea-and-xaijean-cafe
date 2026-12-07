"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** Browsers only allow sound after a tap: opens the audio context on the first one. `on` is true only while it can play. */
export function useSound() {
  const audio = useRef<AudioContext | null>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    // Every tap, not once: the browser can pause sound later (app in the background, a speaker gone), and `on` follows it.
    const unlock = () => {
      const ctx = (audio.current ??= new AudioContext());
      ctx.onstatechange = () => setOn(ctx.state === "running");
      void ctx.resume().then(() => setOn(ctx.state === "running"), () => {});
    };
    // "click", not "pointerdown": hiding the sound banner on pointerdown shifted the board, so the first tap missed its button.
    window.addEventListener("click", unlock);
    return () => window.removeEventListener("click", unlock);
  }, []);
  return { on, chime: useCallback(() => chime(audio.current), []) };
}

/** A short two-tone chime, no audio file needed. Silent until the first tap unlocks audio. */
function chime(ctx: AudioContext | null) {
  if (!ctx) return;
  // A page that was tapped before may resume on its own; if the browser refuses, the banner asks for a tap.
  if (ctx.state !== "running") return void ctx.resume().then(() => ctx.state === "running" && notes(ctx), () => {});
  notes(ctx);
}

function notes(ctx: AudioContext) {
  [880, 1320].forEach((hz, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = ctx.currentTime + i * 0.18;
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.35);
  });
}
