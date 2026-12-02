// @vitest-environment jsdom
import { Theme } from "@astryxdesign/core/theme";
import { Thumbnail } from "@remotion/player";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultThemeSlug, themes } from "../../src/astryx-themes";
import { ReplayScene } from "../../src/replay/ReplayScene";
import { buildTimeline, dayToFrame, PAGE_TIMING } from "../../src/replay/timeline";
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
    reward: 0, weightKg: 80 - i * 0.01, sleepH: 7.2, steps: 8000, adherence: 0.7, recovery: 0.6, calorieTarget: 2000, ...over,
  };
}
const ppo: EpisodeResult = {
  policy: "ppo",
  days: Array.from({ length: 60 }, (_, i) => rec(i, i === 9 ? { action: 1, intervention: true, clipped: ["calorie_floor"] } : {})),
  totalReward: 0, interventions: 1, startWeightKg: 80,
};
const rule: EpisodeResult = { ...ppo, policy: "rule_based", days: ppo.days.map((d) => ({ ...d, action: 0, intervention: false, clipped: [] })) };
const tl = buildTimeline(ppo.days, PAGE_TIMING);

function frame(n: number, policy: "ppo" | "rule" = "ppo", layout?: "full" | "stage") {
  render(
    <Theme theme={themes[defaultThemeSlug]}>
      <Thumbnail
        component={ReplayScene}
        inputProps={{ episodes: { ppo, rule }, policy, layout }}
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
});
