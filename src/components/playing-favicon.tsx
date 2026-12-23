"use client";

import { useEffect } from "react";
import { usePreviewPlayer } from "@/components/preview-player";

const ORBIT_ICON = "/icon-orbit.svg";
const SWAP_MS = 1500;

// While a preview plays, the tab icon alternates between the brand's S and the
// orbit, so the tab making the sound is easy to spot. Only the SVG icon is
// touched: browsers that ignore it keep showing the static favicon.ico.
export function PlayingFavicon() {
  const playing = usePreviewPlayer().playingId !== null;

  useEffect(() => {
    if (!playing) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let original: string | null = null;

    // Looked up on every swap rather than once: Next replaces the icon tags
    // when the visitor changes page, and the music outlives the page.
    function swap(stopping = false) {
      const link = document.querySelector<HTMLLinkElement>(
        'link[rel="icon"][type="image/svg+xml"]',
      );
      if (!link) return;

      if (link.getAttribute("href") === ORBIT_ICON) {
        if (original) link.setAttribute("href", original);
      } else if (!stopping) {
        original = link.getAttribute("href");
        link.setAttribute("href", ORBIT_ICON);
      }
    }

    const timer = setInterval(() => swap(), SWAP_MS);
    return () => {
      clearInterval(timer);
      swap(true);
    };
  }, [playing]);

  return null;
}
