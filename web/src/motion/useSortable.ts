/**
 * Pointer dragging for a list or grid of equal slots. While dragging, items only
 * move with `translate`, so their order in the page stays put until the drop;
 * FlipRegion then settles every item from where it is on screen.
 */
import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { stopFlip } from "./FlipRegion";
import { nearestSlot, slotWhileDragging } from "./math";

export function useSortable(onDrop: (id: string, to: number) => void) {
  const [dragged, setDragged] = useState<string | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  function start(event: ReactPointerEvent, id: string, items: [string, HTMLElement][]) {
    if (event.button !== 0 || !event.isPrimary || stop.current) return;
    const from = items.findIndex(([key]) => key === id);
    if (from < 0) return;
    const element = items[from][1];
    const slots = items.map(([, e]) => ({ x: e.offsetLeft, y: e.offsetTop }));
    const centres = items.map(([, e]) => ({ x: e.offsetLeft + e.offsetWidth / 2, y: e.offsetTop + e.offsetHeight / 2 }));
    const { pointerId, clientX: startX, clientY: startY } = event;
    // The page scrolls inside its own container, so follow the item's own slot instead of a scroll offset.
    const slotOnScreen = () => {
      const held = element.style.translate;
      element.style.translate = "none";
      const box = element.getBoundingClientRect();
      element.style.translate = held;
      return box;
    };
    let pointer = { x: startX, y: startY };
    let grab = { x: 0, y: 0 };
    let over = from;
    let isLifted = false;
    let frame = 0;

    const place = () => {
      const slot = slotOnScreen();
      const x = pointer.x - grab.x - slot.left;
      const y = pointer.y - grab.y - slot.top;
      element.style.translate = `${x}px ${y}px`;
      const next = nearestSlot(centres, { x: centres[from].x + x, y: centres[from].y + y });
      if (next === over) return;
      over = next;
      items.forEach(([, e], i) => {
        if (i === from) return;
        const to = slots[slotWhileDragging(i, from, over)];
        e.style.translate = `${to.x - slots[i].x}px ${to.y - slots[i].y}px`;
      });
    };
    const scrollAtEdges = () => {
      const edge = 90;
      const speed =
        pointer.y < edge ? pointer.y - edge : pointer.y > window.innerHeight - edge ? pointer.y - window.innerHeight + edge : 0;
      if (speed) {
        let box: HTMLElement | null = element.parentElement;
        while (box && (box.scrollHeight <= box.clientHeight || !/auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
        (box ?? document.scrollingElement)?.scrollBy(0, speed / 8);
        place();
      }
      frame = requestAnimationFrame(scrollAtEdges);
    };
    const lift = () => {
      isLifted = true;
      // Grabbed while still settling: keep it where it is on screen.
      const box = element.getBoundingClientRect();
      grab = { x: startX - box.left, y: startY - box.top };
      stopFlip(element);
      setDragged(id);
      frame = requestAnimationFrame(scrollAtEdges);
    };
    const finish = (to: number) => {
      stop.current?.();
      if (!isLifted) return;
      setDragged(null);
      onDrop(id, to);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      pointer = { x: e.clientX, y: e.clientY };
      if (!isLifted && Math.hypot(pointer.x - startX, pointer.y - startY) < 4) return;
      if (!isLifted) lift();
      place();
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId === pointerId) finish(over);
    };
    const onCancel = (e: PointerEvent) => {
      if (e.pointerId === pointerId) finish(from);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish(from);
    };
    stop.current = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey);
      stop.current = null;
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey);
  }

  return { dragged, start };
}
