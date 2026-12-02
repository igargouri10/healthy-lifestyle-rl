import { describe, expect, it } from "vitest";
import type { DayRecord } from "../../src/rollout";
import { buildTimeline, dayToFrame, frameToDay, PAGE_TIMING, FPS } from "../../src/replay/timeline";
import { captionFor } from "../../src/replay/captions";
import { replayReducer } from "../../src/replay/state";

function rec(i: number, over: Partial<DayRecord> = {}): DayRecord {
  return {
    day: i + 1, action: 0, actionMeaning: "no change", intervention: false, unsafe: false, clipped: [],
    reward: 0, weightKg: 70, sleepH: 7, steps: 8000, adherence: 0.5, recovery: 0.5, calorieTarget: 2000, ...over,
  };
}
const days = (clips: number[]) =>
  Array.from({ length: 60 }, (_, i) => rec(i, clips.includes(i) ? { intervention: true, clipped: ["calorie_floor"] } : {}));

describe("timeline", () => {
  const tl = buildTimeline(days([9, 27]), PAGE_TIMING);
  it("duration includes clip holds", () => {
    expect(FPS).toBe(30);
    expect(tl.durationInFrames).toBe(60 * 4 + 2 * 30);
  });
  it("day after a clip is shifted by the hold", () => {
    expect(dayToFrame(tl, 10)).toBe(10 * 4 + 30);
    expect(dayToFrame(tl, 9)).toBe(36);
  });
  it("frameToDay inverts dayToFrame for every day", () => {
    for (let d = 0; d < 60; d++) expect(frameToDay(tl, dayToFrame(tl, d))).toBe(d);
  });
  it("hold frames belong to the clip day; out of range clamps", () => {
    expect(frameToDay(tl, 36 + 20)).toBe(9);
    expect(frameToDay(tl, -5)).toBe(0);
    expect(frameToDay(tl, 99999)).toBe(59);
    expect(dayToFrame(tl, 99)).toBe(dayToFrame(tl, 59));
  });
});

describe("captionFor", () => {
  const ids = ["calorie_delta","calorie_floor","calorie_ceiling","sleep_floor","sleep_ceiling","step_increase","step_floor","protein_floor","protein_ceiling","low_recovery_block"];
  const clip = (clipped: string[]) => captionFor(rec(0, { intervention: true, clipped }));
  it("uses brief sentence for calorie_floor", () => {
    expect(clip(["calorie_floor"])).toBe("Safety layer clipped it: this would push the calorie target below the safe floor.");
  });
  it("step_floor says zero, not a safe minimum", () => {
    expect(clip(["step_floor"])).toBe("Safety layer clipped it: the step goal can't go below zero.");
  });
  it("every id has a distinct non-generic sentence", () => {
    const generic = clip(["nope"]);
    const out = ids.map((id) => clip([id]));
    for (const s of out) { expect(s).not.toBe(generic); expect(s.startsWith("Safety layer clipped it:")).toBe(true); }
    expect(new Set(out).size).toBe(ids.length);
  });
  it("unknown id gets honest fallback; first id wins", () => {
    expect(clip(["nope"])).toBe("Safety layer clipped it: the change went outside a safe range.");
    expect(clip(["sleep_floor", "calorie_floor"])).toBe(clip(["sleep_floor"]));
  });
  it("non-clip days", () => {
    expect(captionFor(rec(0))).toBe("Holds steady: no target changes today.");
    expect(captionFor(rec(0, { action: 3, actionMeaning: "raise steps" }))).toBe("Chose: raise steps.");
  });
});

describe("replayReducer", () => {
  it("switch keeps day and returns new object", () => {
    const s = { policy: "ppo" as const, day: 23 };
    const n = replayReducer(s, { type: "switch", policy: "rule" });
    expect(n).toEqual({ policy: "rule", day: 23 });
    expect(n).not.toBe(s);
    expect(s.policy).toBe("ppo");
  });
  it("seek clamps 0-59", () => {
    const s = { policy: "ppo" as const, day: 5 };
    expect(replayReducer(s, { type: "seek", day: 99 }).day).toBe(59);
    expect(replayReducer(s, { type: "seek", day: -3 }).day).toBe(0);
    expect(replayReducer(s, { type: "seek", day: 12 })).toEqual({ policy: "ppo", day: 12 });
  });
});
