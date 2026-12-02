"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** Browsers only allow sound after a tap: opens the audio context on the first one. `on` turns true once it can play. */
export function useSound() {
  const audio = useRef<AudioContext | null>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const unlock = () => {
      audio.current ??= new AudioContext();
      void audio.current.resume().then(() => setOn(true));
    };
    // "click", not "pointerdown": hiding the sound banner on pointerdown shifted the board, so the first tap missed its button.
    window.addEventListener("click", unlock, { once: true });
    return () => window.removeEventListener("click", unlock);
  }, []);
  return { on, chime: useCallback(() => chime(audio.current), []) };
}

/** A short two-tone chime, no audio file needed. Silent until the first tap unlocks audio. */
function chime(ctx: AudioContext | null) {
  if (!ctx || ctx.state !== "running") return;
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
