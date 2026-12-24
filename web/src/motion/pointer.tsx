/** Pointer-following details for a mouse. motion.css shows them only where there is a fine pointer and motion is welcome. */
import { VStack } from "@astryxdesign/core/Layout";
import { useEffect, type PointerEvent, type ReactNode } from "react";
import { magneticPull } from "./math";

function lean(element: HTMLElement, x: number, y: number) {
  element.style.setProperty("--lean-x", `${x}px`);
  element.style.setProperty("--lean-y", `${y}px`);
}

/** Leans its child a few pixels towards the mouse. The wrapper stays put, so the target does not run away. */
export function Magnetic({ children }: { children: ReactNode }) {
  return (
    <VStack
      data-magnetic
      onPointerMove={(e: PointerEvent<HTMLElement>) => {
        if (e.pointerType !== "mouse") return;
        const box = e.currentTarget.getBoundingClientRect();
        lean(
          e.currentTarget,
          magneticPull(e.clientX - box.left - box.width / 2, 6),
          magneticPull(e.clientY - box.top - box.height / 2, 4),
        );
      }}
      onPointerLeave={(e: PointerEvent<HTMLElement>) => lean(e.currentTarget, 0, 0)}
    >
      {children}
    </VStack>
  );
}

/** Props for a group of cards that share one soft light under the mouse. */
export const spotlight = {
  "data-spotlight": "",
  onPointerMove: (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    const cards = [...e.currentTarget.children] as HTMLElement[];
    const boxes = cards.map((card) => card.getBoundingClientRect());
    cards.forEach((card, i) => {
      card.style.setProperty("--light-x", `${e.clientX - boxes[i].left}px`);
      card.style.setProperty("--light-y", `${e.clientY - boxes[i].top}px`);
    });
    e.currentTarget.dataset.lit = "";
  },
  onPointerLeave: (e: PointerEvent<HTMLElement>) => {
    delete e.currentTarget.dataset.lit;
  },
};

/** :active covers the mouse and the space bar but not Enter; this marks a button pressed with either key. */
export function usePressedKeys() {
  useEffect(() => {
    let pressed: HTMLElement | null = null;
    const release = () => {
      pressed?.removeAttribute("data-key-pressed");
      pressed = null;
    };
    const press = (e: KeyboardEvent) => {
      if (e.repeat || (e.key !== "Enter" && e.key !== " ") || !(e.target instanceof HTMLButtonElement)) return;
      release();
      pressed = e.target;
      pressed.setAttribute("data-key-pressed", "");
    };
    document.addEventListener("keydown", press);
    document.addEventListener("keyup", release);
    window.addEventListener("blur", release);
    return () => {
      document.removeEventListener("keydown", press);
      document.removeEventListener("keyup", release);
      window.removeEventListener("blur", release);
    };
  }, []);
}
