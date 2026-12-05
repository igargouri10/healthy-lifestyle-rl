import type { DayRecord } from "../rollout";

export const FPS = 30;

export interface TimelineOptions {
  framesPerDay: number;
  clipHoldFrames: number;
}

export interface Timeline {
  startFrame: number[];
  durationInFrames: number;
}

/** About 8 s for 60 days plus about 1 s per safety-clip day. */
export const PAGE_TIMING: TimelineOptions = { framesPerDay: 4, clipHoldFrames: 30 };

/** Day d (0-based) spans framesPerDay frames; a clip day holds clipHoldFrames more after them. */
export function buildTimeline(days: DayRecord[], o: TimelineOptions): Timeline {
  const startFrame: number[] = [];
  let frame = 0;
  for (const d of days) {
    startFrame.push(frame);
    frame += o.framesPerDay + (d.intervention ? o.clipHoldFrames : 0);
  }
  return { startFrame, durationInFrames: frame };
}

/** Day whose [start, nextStart) span contains the frame, clamped to the valid day range. */
export function frameToDay(tl: Timeline, frame: number): number {
  const last = tl.startFrame.length - 1;
  if (last < 0) return 0;
  let lo = 0;
  let hi = last;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (tl.startFrame[mid] <= frame) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

export function dayToFrame(tl: Timeline, day: number): number {
  const last = tl.startFrame.length - 1;
  if (last < 0) return 0;
  return tl.startFrame[Math.min(Math.max(Math.trunc(day), 0), last)];
}

/** Frames the safety shield takes to rise on a clip day (ReplayScene). */
export const SHIELD_RISE_FRAMES = 6;
/** Fraction of a clip day's span at which the blocked token reaches the shield (ReplayScene). */
export const TOKEN_AT_SHIELD = 0.3;

/**
 * The frame a user seek (scrubber, policy switch) lands on for a day: one where
 * the day reads as settled. Gauges have finished easing to the day's values
 * (the last base frame), and on a safety-clip day the shield is raised with the
 * blocked token at it. dayToFrame's first frame would still show the previous
 * day's gauges and, on a clip day, no shield.
 */
export function settledFrame(tl: Timeline, o: TimelineOptions, day: number): number {
  const last = tl.startFrame.length - 1;
  if (last < 0) return 0;
  const d = Math.min(Math.max(Math.trunc(day), 0), last);
  const start = tl.startFrame[d];
  const end = d < last ? tl.startFrame[d + 1] : tl.durationInFrames;
  const span = end - start;
  const settled = Math.max(0, o.framesPerDay - 1);
  const local =
    span > o.framesPerDay
      ? Math.max(settled, SHIELD_RISE_FRAMES, Math.round(span * TOKEN_AT_SHIELD))
      : settled;
  return start + Math.min(local, span - 1);
}
