"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type Sound = (ctx: AudioContext) => void;

/** Browsers only allow sound after a tap: opens the audio context on the first one. `on` is true only while it can play. */
export function useSound(sound: Sound = softChime) {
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
  return { on, chime: useCallback(() => play(audio.current, sound), [sound]) };
}

/** Silent until the first tap unlocks audio. */
function play(ctx: AudioContext | null, sound: Sound) {
  if (!ctx) return;
  // A page that was tapped before may resume on its own; if the browser refuses, the banner asks for a tap.
  if (ctx.state !== "running") return void ctx.resume().then(() => ctx.state === "running" && sound(ctx), () => {});
  sound(ctx);
}

/** One note, no audio file needed: `loud` (0 to 1) at `at` seconds from now, fading out over `secs`. */
function strike(ctx: AudioContext, hz: number, at: number, loud: number, secs: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const t = ctx.currentTime + at;
  osc.frequency.value = hz;
  gain.gain.setValueAtTime(loud, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + secs);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + secs);
}

/** A short, soft two-tone chime, for the Customer's own phone. */
function softChime(ctx: AudioContext) {
  [880, 1320].forEach((hz, i) => strike(ctx, hz, i * 0.18, 0.25, 0.35));
}

/** A doorbell, "ding-dong" twice, to be heard across the shop: about as loud as it goes before it distorts. */
export function dingDong(ctx: AudioContext) {
  const DING = 988;
  const DONG = 784;
  [[DING, 0], [DONG, 0.55], [DING, 1.6], [DONG, 2.15]].forEach(([hz, at]) => {
    strike(ctx, hz, at, 0.5, 1.6);
    // a metal chime bar's overtones, which small tablet speakers carry best
    strike(ctx, hz * 2.76, at, 0.3, 1);
    strike(ctx, hz * 5.4, at, 0.12, 0.5);
  });
}
