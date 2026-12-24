/** Pure helpers behind the page's interface motion, free of the DOM so they can be tested. */

export interface Point {
  x: number;
  y: number;
}

export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  if (from === to || !(from in list) || !(to in list)) return next;
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

/** Slot whose centre is closest to `point`. Works for one column and for a grid. */
export function nearestSlot(centres: readonly Point[], point: Point): number {
  let best = 0;
  centres.forEach((c, i) => {
    if (Math.hypot(c.x - point.x, c.y - point.y) < Math.hypot(centres[best].x - point.x, centres[best].y - point.y)) best = i;
  });
  return best;
}

/** Slot that item `index` takes while the item from slot `from` hovers over slot `over`. */
export function slotWhileDragging(index: number, from: number, over: number): number {
  if (index === from) return over;
  if (index > from && index <= over) return index - 1;
  if (index < from && index >= over) return index + 1;
  return index;
}

export interface Move<T> {
  id: T;
  via: "key" | "drag";
  before: T[];
}

/** Arrow-key steps of one item in a row count as one move, so one undo takes it all the way back. */
export function recordMove<T>(history: readonly Move<T>[], move: Move<T>): Move<T>[] {
  const last = history[history.length - 1];
  if (last && move.via === "key" && last.via === "key" && last.id === move.id) return [...history];
  return [...history, move];
}

/**
 * Start offset for content that changes sideways. Panels sit `distance` apart on
 * an imaginary track; `currentX` is where the content is now, so a switch that is
 * reversed halfway carries on from the same point.
 */
export function slideStart(from: number, to: number, currentX: number, distance: number): number {
  if (from === to) return currentX;
  return Math.max(-distance, Math.min(distance, Math.sign(to - from) * distance + currentX));
}

/** Pull towards the pointer, limited to `limit` pixels. */
export function magneticPull(offset: number, limit: number): number {
  return Math.max(-limit, Math.min(limit, offset * 0.25));
}

/** Ease-out cubic between two figures; `progress` runs from 0 to 1. */
export function countAt(from: number, to: number, progress: number): number {
  if (progress >= 1) return to;
  return from + (to - from) * (1 - (1 - Math.max(0, progress)) ** 3);
}
