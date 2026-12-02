"use client";
import { useEffect } from "react";

/**
 * Slim pill scrollbars that show only while an area scrolls (styles: bontea-kiosk.css, "k-autobar"). Marks whatever is
 * scrolling with data-scrolling for a moment so the CSS can show its scrollbar only then. Used by the Kiosk and the Staff app.
 */
export function useAutoScrollbars() {
  useEffect(() => {
    const timers = new Map<Element, number>();
    document.documentElement.classList.add("k-autobar");
    const onScroll = (e: Event) => {
      const el = e.target instanceof Element ? e.target : document.documentElement;
      el.setAttribute("data-scrolling", "");
      clearTimeout(timers.get(el));
      timers.set(el, window.setTimeout(() => el.removeAttribute("data-scrolling"), 900));
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener("scroll", onScroll, { capture: true });
      timers.forEach(clearTimeout);
      document.documentElement.classList.remove("k-autobar");
    };
  }, []);
}
