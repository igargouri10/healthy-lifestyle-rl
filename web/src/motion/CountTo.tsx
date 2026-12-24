/**
 * A figure that counts to its value: from 0 when it first appears, then from
 * the old value to the new one. Screen readers get the final value only.
 */
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { useEffect, useRef, useState } from "react";
import { readReduced } from "../three/useSmoothed";
import { countAt } from "./math";

const DURATION_MS = 350;

export function CountTo({ value, format }: { value: number; format: (value: number) => string }) {
  const current = useRef(readReduced() ? value : 0);
  const [shown, setShown] = useState(current.current);
  useEffect(() => {
    const from = current.current;
    if (from === value) return;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const progress = readReduced() ? 1 : (now - start) / DURATION_MS;
      current.current = countAt(from, value, progress);
      setShown(current.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <>
      <VisuallyHidden>{format(value)}</VisuallyHidden>
      <data value={value} aria-hidden data-count>
        {format(shown)}
      </data>
    </>
  );
}
