const LEAVE_MS = 200; // a little over --dur-fast, the exit length in motion.css

/**
 * A ref for an overlay's root (ref={leaveAnimation}) that plays its close animation after React removes it: a copy of
 * its DOM runs the reversed open animation (motion.css, .is-closing) in its place, then goes. So every way an overlay
 * closes animates (Close, the scrim, Escape, a parent closing it after a save) without the callers keeping it mounted.
 */
export const leaveAnimation = (node: HTMLElement | null) => leave(node, false);

/** The same for an item in a list (ref={leaveInPlace}): the copy fades over its old spot while the items below close the gap. Its parent must be position: relative. */
export const leaveInPlace = (node: HTMLElement | null) => leave(node, true);

function leave(node: HTMLElement | null, inPlace: boolean) {
  const parent = node?.parentNode;
  if (!node || !parent) return;
  // React 19 runs this when it detaches the node, in the same commit that removes it, before the browser paints.
  return () => {
    const next = node.nextSibling;
    const spot = inPlace && { top: node.offsetTop, left: node.offsetLeft, width: node.offsetWidth }; // measured while still laid out
    queueMicrotask(() => {
      // Still in the page: React's dev double-mount. Parent gone too: the whole screen changed, nothing to show.
      if (node.isConnected || !parent.isConnected || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const ghost = node.cloneNode(true) as HTMLElement;
      ghost.classList.add("is-closing");
      ghost.setAttribute("aria-hidden", "true");
      ghost.inert = true;
      for (const el of ghost.querySelectorAll("[id]")) el.removeAttribute("id");
      if (spot) Object.assign(ghost.style, { position: "absolute", margin: "0", top: `${spot.top}px`, left: `${spot.left}px`, width: `${spot.width}px` });
      parent.insertBefore(ghost, next?.parentNode === parent ? next : null);
      setTimeout(() => ghost.remove(), LEAVE_MS);
    });
  };
}
