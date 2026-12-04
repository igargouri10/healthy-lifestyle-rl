// @vitest-environment jsdom
import { Theme } from "@astryxdesign/core/theme";
import { Thumbnail } from "@remotion/player";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultThemeSlug, themes } from "../../src/astryx-themes";
import { ReplayScene } from "../../src/replay/ReplayScene";
import { buildTimeline, dayToFrame, PAGE_TIMING, settledFrame } from "../../src/replay/timeline";
import type { DayRecord, EpisodeResult } from "../../src/rollout";

// jsdom has no WebGL, so the scene takes its 2D path and never mounts ThreeCanvas.
// Mocking these packages also keeps the CommonJS build of three.js (and its
// deprecation warning) out of the test.
vi.mock("@remotion/three", () => ({ ThreeCanvas: () => null }));
vi.mock("@react-three/drei", () => ({ RoundedBox: () => null }));

afterEach(cleanup);

function rec(i: number, over: Partial<DayRecord> = {}): DayRecord {
  return {
    day: i + 1, action: 5, actionMeaning: "increase sleep target", intervention: false, unsafe: false, clipped: [],
    reward: 0, weightKg: 80 - i * 0.5, sleepH: 7.2, steps: 8000, adherence: 0.7, recovery: 0.6, calorieTarget: 2000, ...over,
  };
}
const ppo: EpisodeResult = {
  policy: "ppo",
  days: Array.from({ length: 60 }, (_, i) => rec(i, i === 9 ? { action: 1, intervention: true, clipped: ["calorie_floor"] } : {})),
  totalReward: 0, interventions: 1, startWeightKg: 80,
};
const rule: EpisodeResult = { ...ppo, policy: "rule_based", days: ppo.days.map((d) => ({ ...d, action: 0, intervention: false, clipped: [] })) };
const tl = buildTimeline(ppo.days, PAGE_TIMING);

function frame(n: number, policy: "ppo" | "rule" = "ppo", layout?: "full" | "stage", extra: { reducedMotion?: boolean } = {}) {
  render(
    <Theme theme={themes[defaultThemeSlug]}>
      <Thumbnail
        component={ReplayScene}
        inputProps={{ episodes: { ppo, rule }, policy, layout, ...extra }}
        frameToDisplay={n}
        durationInFrames={tl.durationInFrames}
        fps={30}
        compositionWidth={1280}
        compositionHeight={720}
      />
    </Theme>,
  );
}

describe("ReplayScene (no WebGL)", () => {
  it("shows the day, the caption and the gauges for that frame", () => {
    frame(dayToFrame(tl, 4));
    expect(screen.getByText("Day 5 / 60")).toBeInTheDocument();
    expect(screen.getByText("PPO agent")).toBeInTheDocument();
    expect(screen.getByText("Today's state")).toBeInTheDocument();
    expect(screen.getByText("Adherence")).toBeInTheDocument();
  });

  it("names the clipped component on a safety day", () => {
    frame(dayToFrame(tl, 9) + 10);
    expect(screen.getByText("Day 10 / 60")).toBeInTheDocument();
    expect(screen.getByText(/would push the calorie target below the safe floor/)).toBeInTheDocument();
  });

  it('layout="stage" fills the frame with the stage: day counter, no caption, no gauges', () => {
    frame(dayToFrame(tl, 9) + 10, "ppo", "stage");
    expect(screen.getByText("Day 10 / 60")).toBeInTheDocument();
    expect(screen.queryByText("Today's state")).toBeNull();
    expect(screen.queryByText("Adherence")).toBeNull();
    expect(screen.queryByText(/would push the calorie target/)).toBeNull();
  });

  it("labels the rule-based policy", () => {
    frame(0, "rule");
    expect(screen.getByText("Rule-based")).toBeInTheDocument();
    expect(screen.getByText(/Holds steady/)).toBeInTheDocument();
  });

  it("a seek lands on a settled frame: the gauges show that day's values, not the previous day's", () => {
    // Day 5 weighs 78.00 kg, day 4 78.50 kg.
    frame(settledFrame(tl, PAGE_TIMING, 4));
    expect(screen.getByText("Day 5 / 60")).toBeInTheDocument();
    expect(screen.getByText("78.00 kg")).toBeInTheDocument();
  });

  it("a seek to a safety-clip day shows the raised shield and the blocked token", () => {
    const f = settledFrame(tl, PAGE_TIMING, 9);
    frame(f);
    expect(screen.getByText("Day 10 / 60")).toBeInTheDocument();
    expect(document.querySelector(".lucide-shield-alert")).not.toBeNull();
    expect(screen.getByText("− calories")).toBeInTheDocument();
    expect(screen.getByText("75.50 kg")).toBeInTheDocument();
  });
});

describe("ReplayScene with reducedMotion (no tweens)", () => {
  it("on a day's first frame the gauges already show the day's values and the token rests at the person", () => {
    frame(dayToFrame(tl, 4), "ppo", "full", { reducedMotion: true });
    expect(screen.getByText("78.00 kg")).toBeInTheDocument();
    const token = screen.getByText("+ sleep");
    expect(token.style.opacity).toBe("1");
    // The person stands at 0.82 of the 780-unit stage; the token rests 0.08 before it.
    expect(parseFloat(token.style.left)).toBeCloseTo((0.82 - 0.08) * 780, 3);
  });

  it("on a clip day's first frame the shield is up and the token rests at it", () => {
    frame(dayToFrame(tl, 9), "ppo", "full", { reducedMotion: true });
    expect(document.querySelector(".lucide-shield-alert")).not.toBeNull();
    const token = screen.getByText("− calories");
    expect(token.style.opacity).toBe("1");
    expect(parseFloat(token.style.left)).toBeCloseTo((0.55 - 0.06) * 780, 3);
  });

  it("without reducedMotion the same first frame still eases from the previous day", () => {
    frame(dayToFrame(tl, 4));
    expect(screen.getByText("78.50 kg")).toBeInTheDocument();
  });
});
