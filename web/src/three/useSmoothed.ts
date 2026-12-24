/**
 * Page-side motion for the 3D objects. The objects themselves are pure
 * (props in, pose out); these hooks produce the changing props. Under
 * `prefers-reduced-motion: reduce` every hook returns its resting value at
 * once: no springs, no tweens, and a clock frozen at 0.
 */
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReduced(onChange: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia(REDUCED_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export function readReduced(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(REDUCED_QUERY).matches;
}

export function useReducedMotion(): boolean {
  return useSyncExternalStore(subscribeReduced, readReduced, () => false);
}

/**
 * Spring towards `target`. Slightly under-damped so values settle with the
 * small overshoot of the mockup's cubic-bezier(.3,1.4,.5,1) transitions.
 */
export function useSmoothed(target: number, opts?: { stiffness?: number }): number {
  const stiffness = opts?.stiffness ?? 120;
  const reduced = useReducedMotion();
  const [value, setValue] = useState(target);
  const state = useRef({ x: target, v: 0 });

  useEffect(() => {
    if (reduced) {
      state.current = { x: target, v: 0 };
      return;
    }
    const damping = 2 * 0.7 * Math.sqrt(stiffness);
    const eps = 1e-4 * Math.max(1, Math.abs(target));
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = state.current;
      s.v += (stiffness * (target - s.x) - damping * s.v) * dt;
      s.x += s.v * dt;
      if (Math.abs(target - s.x) < eps && Math.abs(s.v) < eps) {
        state.current = { x: target, v: 0 };
        setValue(target);
        return;
      }
      setValue(s.x);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, reduced, stiffness]);

  return reduced ? target : value;
}

/**
 * Progress 0 to 1 over `durationS` seconds after `value` changes, with the
 * value seen before the change. At rest (and under reduced motion) t is 1.
 */
export function useChange<T>(value: T, durationS: number): { t: number; previous: T } {
  const reduced = useReducedMotion();
  const [s, setS] = useState({ value, previous: value, t: 1 });
  if (!Object.is(s.value, value)) {
    // React's "adjust state when a prop changes" pattern: restart at t = 0.
    setS({ value, previous: s.value, t: 0 });
  }

  const restarting = s.t < 1;
  useEffect(() => {
    // Only a change starts the tween; mount (t = 1) does not.
    if (reduced || !restarting) return;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1000 / durationS);
      setS((prev) => ({ ...prev, t }));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [s.value, reduced, durationS]); // eslint-disable-line react-hooks/exhaustive-deps

  return reduced ? { t: 1, previous: value } : { t: s.t, previous: s.previous };
}

/** Seconds since mount, advancing every frame. Frozen at 0 under reduced motion. */
export function useClock(): number {
  const reduced = useReducedMotion();
  const [t, setT] = useState(0);
  useEffect(() => {
    if (reduced) return;
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      setT((now - start) / 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);
  return reduced ? 0 : t;
}
