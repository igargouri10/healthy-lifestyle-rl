/**
 * Items inside `container` glide to their new places whenever `watch` changes.
 * A class component, because getSnapshotBeforeUpdate is the one React hook that
 * sees the old positions, a running glide included: a second change halfway
 * through carries on from where the items are.
 */
import { Component, type ReactNode, type RefObject } from "react";
import { canAnimate, GLIDE } from "./canAnimate";
import type { Point } from "./math";

const FLIP_ID = "flip";

/** Stops an item's glide, for a drag that takes over from it. */
export function stopFlip(element: Element): void {
  for (const animation of element.getAnimations?.() ?? []) if (animation.id === FLIP_ID) animation.cancel();
}

export interface FlipRegionProps {
  container: RefObject<HTMLElement | null>;
  /** The moving items, as [id, element]. */
  items: (container: HTMLElement) => [string, HTMLElement][];
  watch: string;
  children: ReactNode;
}

export class FlipRegion extends Component<FlipRegionProps> {
  private measure(): Map<string, Point> {
    const container = this.props.container.current;
    if (!container) return new Map();
    const origin = container.getBoundingClientRect();
    return new Map(
      this.props.items(container).map(([id, element]) => {
        const box = element.getBoundingClientRect();
        return [id, { x: box.left - origin.left, y: box.top - origin.top }];
      }),
    );
  }

  getSnapshotBeforeUpdate(previous: FlipRegionProps): Map<string, Point> | null {
    return previous.watch === this.props.watch ? null : this.measure();
  }

  componentDidUpdate(_props: FlipRegionProps, _state: unknown, before: Map<string, Point> | null) {
    const container = this.props.container.current;
    if (!before || !container) return;
    const items = this.props.items(container);
    for (const [, element] of items) {
      // useSortable leaves its drag offset inline; the drop hands over to this glide.
      element.style.translate = "";
      stopFlip(element);
    }
    if (!canAnimate(container)) return;
    const after = this.measure();
    for (const [id, element] of items) {
      const from = before.get(id);
      const to = after.get(id);
      if (!from || !to) continue;
      const x = from.x - to.x;
      const y = from.y - to.y;
      if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) continue;
      element.animate([{ transform: `translate(${x}px, ${y}px)`, offset: 0 }], { id: FLIP_ID, duration: 300, easing: GLIDE });
    }
  }

  render() {
    return this.props.children;
  }
}
