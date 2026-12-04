/**
 * The 45-second walkthrough's storyboard, copy and replay timing. Pure data:
 * no React, no clocks, so tests and the composition share it.
 */
import type { TimelineOptions } from "../replay/timeline";

export const VIDEO = { width: 1920, height: 1080, fps: 30, durationInFrames: 1350 } as const;

export type SceneId = "title" | "profile" | "ppo" | "rule" | "charts" | "end";

/** Scene spans in seconds, [from, to). */
export const STORYBOARD: { id: SceneId; from: number; to: number }[] = [
  { id: "title", from: 0, to: 4 },
  { id: "profile", from: 4, to: 14 },
  { id: "ppo", from: 14, to: 26 },
  { id: "rule", from: 26, to: 32 },
  { id: "charts", from: 32, to: 40 },
  { id: "end", from: 40, to: 45 },
];

/** Scene shown at a frame; frames past the end stay on the last scene. */
export function sceneAt(frame: number, fps: number = VIDEO.fps): SceneId {
  const t = frame / fps;
  const hit = STORYBOARD.find((s) => t >= s.from && t < s.to);
  return hit ? hit.id : t < 0 ? STORYBOARD[0].id : STORYBOARD[STORYBOARD.length - 1].id;
}

/** First frame and length of a scene, in frames. */
export function sceneFrames(id: SceneId, fps: number = VIDEO.fps): { from: number; durationInFrames: number } {
  const s = STORYBOARD.find((x) => x.id === id)!;
  return { from: Math.round(s.from * fps), durationInFrames: Math.round((s.to - s.from) * fps) };
}

export const DISCLAIMER = "Simulation only — not medical advice.";
export const TITLE = "Healthy Lifestyle RL";
export const ONE_LINER = "A PPO agent plans 60 days of lifestyle targets. A safety layer keeps it honest.";
export const HONEST_LINE =
  "Across 20 evaluation episodes per persona, PPO averages 203.6 reward versus 207.1 for the rule-based baseline (DQN 197.0, random 178.0).";
export const LIVE_URL = "https://igargouri10.github.io/healthy-lifestyle-rl/";
export const GITHUB_URL = "https://github.com/igargouri10/healthy-lifestyle-rl";

/**
 * The replay scenes show days 1 to VIDEO_DAYS. In the fixture PPO's only
 * safety clip falls on day 9 and it holds steady from then on, so the first 30
 * days carry every PPO and most rule-based decisions at a readable pace.
 */
export const VIDEO_DAYS = 30;

/** PPO: 30 days x 10 frames + one 2 s hold on the clip day = 360 frames (12 s). */
export const VIDEO_TIMING: TimelineOptions = { framesPerDay: 10, clipHoldFrames: 60 };

/**
 * The rule-based scene opens on PPO's last frame for this many frames, flips
 * the switch, then replays the same 30 days: 12 + 30 x 5 = 162 of its 180
 * frames, holding day 30 for the rest. No clip hold: the baseline is never
 * clipped in the fixture, and a clip day would just play at normal speed.
 */
export const RULE_FLIP_FRAMES = 12;
export const RULE_TIMING: TimelineOptions = { framesPerDay: 5, clipHoldFrames: 0 };
