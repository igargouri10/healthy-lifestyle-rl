/**
 * The shared canvas draws on demand (frameloop="demand"). These helpers ask it
 * for a frame when something visible changed, so idle views stop redrawing.
 */
import { invalidate } from "@react-three/fiber";
import { useEffect } from "react";

/**
 * Request a frame after every render of the calling component. The page-side
 * motion hooks (springs, change tweens, the steps clock) re-render their object
 * on each animation frame while they move, so the canvas redraws exactly as
 * long as something animates, and stops once they settle.
 */
export function useRedraw(): void {
  useEffect(() => {
    invalidate();
  });
}

/** Redraw on scroll (any scroll container: capture phase) and resize, so each view follows its card. */
export function useRedrawOnLayout(): void {
  useEffect(() => {
    const redraw = () => invalidate();
    window.addEventListener("scroll", redraw, { capture: true, passive: true });
    window.addEventListener("resize", redraw);
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(redraw);
    ro?.observe(document.body);
    return () => {
      window.removeEventListener("scroll", redraw, { capture: true });
      window.removeEventListener("resize", redraw);
      ro?.disconnect();
    };
  }, []);
}
