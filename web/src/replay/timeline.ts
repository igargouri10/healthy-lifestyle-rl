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
