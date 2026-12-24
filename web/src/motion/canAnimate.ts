import { readReduced } from "../three/useSmoothed";

export const GLIDE = "cubic-bezier(.2, .8, .2, 1)";

/** False under prefers-reduced-motion, and where the Web Animations API is missing. */
export function canAnimate(element: Element): boolean {
  return typeof element.animate === "function" && !readReduced();
}
