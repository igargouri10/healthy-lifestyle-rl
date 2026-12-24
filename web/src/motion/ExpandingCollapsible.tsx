/**
 * Astryx's Collapsible, growing into its content and back. It animates the
 * height itself (not useAnimatedLayout's translate) because the 3D canvas only
 * redraws when the page's size changes, and its views must follow their cards.
 */
import { Collapsible, type CollapsibleProps } from "@astryxdesign/core/Collapsible";
import { useLayoutEffect, useRef, useState } from "react";
import { canAnimate, GLIDE } from "./canAnimate";

export function ExpandingCollapsible({ trigger, children }: Pick<CollapsibleProps, "trigger" | "children">) {
  const ref = useRef<HTMLDivElement>(null);
  const [isExpanded, setExpanded] = useState(false);
  // The content stays rendered until the closing animation has covered it.
  const [isShown, setShown] = useState(false);
  const running = useRef<Animation | null>(null);
  const from = useRef<number | null>(null);
  const closedHeight = useRef(0);

  const toggle = () => {
    const element = ref.current;
    if (!element) return;
    from.current = element.getBoundingClientRect().height;
    if (!isShown) closedHeight.current = from.current;
    const next = !isExpanded;
    setExpanded(next);
    if (next || !canAnimate(element)) setShown(next);
  };

  useLayoutEffect(() => {
    const element = ref.current;
    const start = from.current;
    from.current = null;
    if (!element || start === null) return;
    running.current?.cancel();
    running.current = null;
    if (!canAnimate(element)) return;
    const end = isExpanded ? element.getBoundingClientRect().height : closedHeight.current;
    const animation = element.animate(
      [
        { height: `${start}px`, overflow: "clip" },
        { height: `${end}px`, overflow: "clip" },
      ],
      { duration: 300, easing: GLIDE, fill: isExpanded ? "none" : "forwards" },
    );
    running.current = animation;
    animation.onfinish = () => {
      if (!isExpanded) setShown(false);
    };
  }, [isExpanded]);

  // Drop the held closed height once the content is really gone.
  useLayoutEffect(() => {
    if (isShown) return;
    running.current?.cancel();
    running.current = null;
  }, [isShown]);

  return (
    <Collapsible ref={ref} isOpen={isShown} onOpenChange={toggle} trigger={trigger}>
      {children}
    </Collapsible>
  );
}
