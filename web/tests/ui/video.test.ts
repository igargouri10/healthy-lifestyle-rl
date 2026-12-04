// @vitest-environment jsdom
import { Thumbnail } from "@remotion/player";
import { cleanup, render, screen } from "@testing-library/react";
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildTimeline } from "../../src/replay/timeline";
import type { EpisodeResult } from "../../src/rollout";
import episode from "../../src/video/episode.json";
import {
  DISCLAIMER,
  GITHUB_URL,
  HONEST_LINE,
  LIVE_URL,
  RULE_FLIP_FRAMES,
  RULE_TIMING,
  sceneAt,
  STORYBOARD,
  VIDEO,
  VIDEO_DAYS,
  VIDEO_TIMING,
} from "../../src/video/storyboard";
import { Walkthrough } from "../../src/video/Walkthrough";

// jsdom has no WebGL; mocking these keeps three.js's CommonJS build out of the test.
vi.mock("@remotion/three", () => ({ ThreeCanvas: () => null }));
vi.mock("@react-three/drei", () => ({ RoundedBox: () => null }));

afterEach(cleanup);

const ppo = episode.ppo as EpisodeResult;
const rule = episode.rule as EpisodeResult;

function frame(n: number) {
  // Walkthrough brings its own Astryx theme, as in the render.
  render(
    createElement(Thumbnail, {
      component: Walkthrough,
      inputProps: {},
      frameToDisplay: n,
      durationInFrames: VIDEO.durationInFrames,
      fps: VIDEO.fps,
      compositionWidth: VIDEO.width,
      compositionHeight: VIDEO.height,
    }),
  );
}

describe("video episode fixture", () => {
  it("is the general_wellness persona with 60 days per policy and a PPO safety clip", () => {
    expect(episode.persona).toBe("general_wellness");
    expect(Number.isInteger(episode.seed)).toBe(true);
    expect(ppo.days).toHaveLength(60);
    expect(rule.days).toHaveLength(60);
    expect(ppo.interventions).toBeGreaterThanOrEqual(1);
    expect(ppo.days.filter((d) => d.intervention)).toHaveLength(ppo.interventions);
    expect(episode.profile.goalType).toBe("general_wellness");
  });

  it("uses the DayRecord field names", () => {
    expect(Object.keys(ppo.days[0]).sort()).toEqual(
      [
        "action", "actionMeaning", "adherence", "calorieTarget", "clipped", "confidence", "day", "intervention",
        "recovery", "reward", "sleepH", "steps", "unsafe", "weightKg",
      ].sort(),
    );
    expect(ppo.days[0].day).toBe(1);
    expect(ppo.days[59].day).toBe(60);
  });
});

describe("storyboard", () => {
  it("covers 45 s at 30 fps, 1920 x 1080", () => {
    expect(VIDEO).toEqual({ width: 1920, height: 1080, fps: 30, durationInFrames: 1350 });
    expect(STORYBOARD.map((s) => s.id)).toEqual(["title", "profile", "ppo", "rule", "charts", "end"]);
    expect(STORYBOARD[STORYBOARD.length - 1].to).toBe(45);
  });

  it("maps frames to scenes", () => {
    expect(sceneAt(0)).toBe("title");
    expect(sceneAt(30 * 4)).toBe("profile");
    expect(sceneAt(30 * 14)).toBe("ppo");
    expect(sceneAt(30 * 26)).toBe("rule");
    expect(sceneAt(30 * 32)).toBe("charts");
    expect(sceneAt(30 * 40)).toBe("end");
    expect(sceneAt(1349)).toBe("end");
  });

  it("fits the PPO highlights into 12 s and the rule-based pass into 6 s", () => {
    expect(buildTimeline(ppo.days.slice(0, VIDEO_DAYS), VIDEO_TIMING).durationInFrames).toBeLessThanOrEqual(360);
    expect(
      RULE_FLIP_FRAMES + buildTimeline(rule.days.slice(0, VIDEO_DAYS), RULE_TIMING).durationInFrames,
    ).toBeLessThanOrEqual(180);
    // The clip day falls inside the shown range, so the video slows on it.
    expect(ppo.days.slice(0, VIDEO_DAYS).some((d) => d.intervention)).toBe(true);
  });
});

describe("Walkthrough scenes (no WebGL)", () => {
  it("opens on the title card with the disclaimer", () => {
    frame(0);
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();
    expect(screen.getByText("Healthy Lifestyle RL")).toBeInTheDocument();
    expect(
      screen.getByText("A PPO agent plans 60 days of lifestyle targets. A safety layer keeps it honest."),
    ).toBeInTheDocument();
  });

  it("ends on the end card with the live URL, GitHub link and disclaimer", () => {
    frame(1349);
    expect(screen.getByText(DISCLAIMER)).toBeInTheDocument();
    expect(LIVE_URL).toBe("https://igargouri10.github.io/healthy-lifestyle-rl/");
    expect(GITHUB_URL).toBe("https://github.com/igargouri10/healthy-lifestyle-rl");
    expect(screen.getByText(LIVE_URL)).toBeInTheDocument();
    expect(screen.getByText(GITHUB_URL)).toBeInTheDocument();
  });

  it("shows the honest result line in the charts scene", () => {
    frame(30 * 39);
    expect(HONEST_LINE).toBe(
      "Across 20 evaluation episodes per persona, PPO averages 203.6 reward versus 207.1 for the rule-based baseline (DQN 197.0, random 178.0).",
    );
    expect(screen.getByText(HONEST_LINE)).toBeInTheDocument();
    expect(screen.getByText("Weight")).toBeInTheDocument();
  });

  it("shows the persona's real values in the profile scene", () => {
    frame(30 * 13);
    expect(screen.getByText("29")).toBeInTheDocument();
    expect(screen.getByText("165 cm")).toBeInTheDocument();
    expect(screen.getAllByText("General wellness").length).toBeGreaterThan(0);
    expect(screen.getAllByText(String(episode.seed)).length).toBeGreaterThan(0);
  });
});
