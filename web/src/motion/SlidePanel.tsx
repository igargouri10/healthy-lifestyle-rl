/** Content that enters from the side the viewer moves to: a later option from the right, an earlier one from the left. */
import { VStack } from "@astryxdesign/core/Layout";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { canAnimate, GLIDE } from "./canAnimate";
import { slideStart } from "./math";

const DISTANCE = 32;

export function SlidePanel({ index, children }: { index: number; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const previous = useRef(index);
  const running = useRef<Animation | null>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    const from = previous.current;
    previous.current = index;
    if (!element || from === index || !canAnimate(element)) return;
    const x = slideStart(from, index, new DOMMatrix(getComputedStyle(element).transform).m41, DISTANCE);
    running.current?.cancel();
    running.current = element.animate(
      [
        { transform: `translateX(${x}px)`, opacity: 1 - Math.abs(x) / DISTANCE },
        { transform: "none", opacity: 1 },
      ],
      { duration: 280, easing: GLIDE },
    );
  }, [index]);
  return (
    <VStack style={{ overflowX: "clip" }}>
      <VStack ref={ref} data-slide>
        {children}
      </VStack>
    </VStack>
  );
}
