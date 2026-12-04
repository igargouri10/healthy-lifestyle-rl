// @vitest-environment jsdom
import { Theme } from "@astryxdesign/core/theme";
import { Thumbnail } from "@remotion/player";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultThemeSlug, themes } from "../../src/astryx-themes";
import { ReplayScene } from "../../src/replay/ReplayScene";
import type { DayRecord, EpisodeResult } from "../../src/rollout";

// Pretend the browser has WebGL, and stand in a marker for the 3D canvas so the
// test can see which stage the scene picked without running three.js.
vi.mock("../../src/three/webgl", () => ({ hasWebGL: () => true }));
vi.mock("@remotion/three", () => ({ ThreeCanvas: () => <canvas data-testid="three-canvas" /> }));
vi.mock("@react-three/drei", () => ({ RoundedBox: () => null }));

afterEach(cleanup);

const days: DayRecord[] = Array.from({ length: 60 }, (_, i) => ({
  day: i + 1, action: 5, actionMeaning: "increase sleep target", intervention: false, unsafe: false, clipped: [],
  reward: 0, weightKg: 80, sleepH: 7.2, steps: 8000, adherence: 0.7, recovery: 0.6, calorieTarget: 2000,
}));
const ep: EpisodeResult = { policy: "ppo", days, totalReward: 0, interventions: 0, startWeightKg: 80 };

function scene(webgl?: boolean) {
  render(
    <Theme theme={themes[defaultThemeSlug]}>
      <Thumbnail
        component={ReplayScene}
        inputProps={{ episodes: { ppo: ep, rule: ep }, policy: "ppo", ...(webgl === undefined ? {} : { webgl }) }}
        frameToDisplay={10}
        durationInFrames={240}
        fps={30}
        compositionWidth={1280}
        compositionHeight={720}
      />
    </Theme>,
  );
}

describe("ReplayScene WebGL fallback", () => {
  it("draws the 3D stage when WebGL is available (the video's default)", () => {
    scene();
    expect(document.querySelector('[data-testid="three-canvas"]')).not.toBeNull();
  });

  it("webgl=false (context lost) draws the 2D Lucide stage instead", () => {
    scene(false);
    expect(document.querySelector('[data-testid="three-canvas"]')).toBeNull();
    expect(document.querySelector(".lucide-cpu")).not.toBeNull();
    expect(document.querySelector(".lucide-user")).not.toBeNull();
  });
});
