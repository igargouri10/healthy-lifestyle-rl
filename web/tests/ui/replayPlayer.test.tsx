// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { forwardRef, useImperativeHandle } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DayRecord, EpisodeResult } from "../../src/rollout";
import { buildTimeline, dayToFrame, PAGE_TIMING, settledFrame } from "../../src/replay/timeline";
import type { RunResult } from "../../src/state/useRun";

// A stand-in for Remotion's Player: records seeks and lets the test emit
// frame updates. It renders nothing, so no ThreeCanvas runs in jsdom.
const fake = vi.hoisted(() => ({
  seekTo: vi.fn(),
  play: vi.fn(),
  frame: 0,
  container: null as HTMLElement | null,
  props: {} as Record<string, unknown>,
  listeners: {} as Record<string, ((e: { detail: unknown }) => void)[]>,
}));

vi.mock("@remotion/player", () => ({
  Player: forwardRef(function FakePlayer(props: Record<string, unknown>, ref) {
    fake.props = props;
    useImperativeHandle(ref, () => ({
      seekTo: fake.seekTo,
      play: fake.play,
      pause: vi.fn(),
      isPlaying: () => false,
      getCurrentFrame: () => fake.frame,
      getContainerNode: () => fake.container,
      addEventListener: (name: string, cb: (e: { detail: unknown }) => void) => {
        (fake.listeners[name] ??= []).push(cb);
      },
      removeEventListener: (name: string, cb: (e: { detail: unknown }) => void) => {
        fake.listeners[name] = (fake.listeners[name] ?? []).filter((x) => x !== cb);
      },
    }));
    return null;
  }),
}));

// The scene itself pulls in @remotion/three and three.js; the wiring test does not need it.
vi.mock("../../src/replay/ReplayScene", () => ({
  COMPOSITION_WIDTH: 1280,
  COMPOSITION_HEIGHT: 720,
  POLICY_LABEL: { ppo: "PPO agent", rule: "Rule-based" },
  ReplayScene: () => null,
}));

import ReplayPlayer from "../../src/replay/ReplayPlayer";

function rec(i: number, over: Partial<DayRecord> = {}): DayRecord {
  return {
    day: i + 1, action: 1, actionMeaning: "decrease calorie target slightly", intervention: false, unsafe: false,
    clipped: [], reward: 0, weightKg: 80, sleepH: 7, steps: 8000, adherence: 0.6, recovery: 0.6, calorieTarget: 2000, ...over,
  };
}
function episode(policy: string, clips: number[]): EpisodeResult {
  const days = Array.from({ length: 60 }, (_, i) =>
    rec(i, clips.includes(i) ? { intervention: true, clipped: ["calorie_floor"] } : {}),
  );
  return { policy, days, totalReward: 0, interventions: clips.length, startWeightKg: 80 };
}

const result = (runId: number): RunResult => ({ runId, ppo: episode("ppo", [2, 5, 8]), rule: episode("rule_based", []) });
const ppoTl = buildTimeline(result(1).ppo.days, PAGE_TIMING);
const ruleTl = buildTimeline(result(1).rule.days, PAGE_TIMING);

const emit = (name: string, detail?: unknown) =>
  act(() => {
    for (const cb of fake.listeners[name] ?? []) cb({ detail });
  });
const emitFrame = (frame: number) => {
  fake.frame = frame;
  emit("frameupdate", { frame });
};

function stubViewport(maxWidth640: boolean, reducedMotion = false) {
  vi.stubGlobal(
    "matchMedia",
    (query: string) =>
      ({
        matches:
          (maxWidth640 && query.includes("max-width: 640px")) ||
          (reducedMotion && query.includes("prefers-reduced-motion: reduce")),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        onchange: null,
        dispatchEvent: () => false,
      }) as unknown as MediaQueryList,
  );
}

beforeEach(() => {
  fake.seekTo.mockClear();
  fake.play.mockClear();
  fake.listeners = {};
  fake.frame = 0;
  fake.container = document.body.appendChild(document.createElement("div"));
});
afterEach(() => {
  fake.container?.remove();
  cleanup();
  vi.unstubAllGlobals();
});

describe("ReplayPlayer wiring", () => {
  it("starts a new result at frame 0 and plays it", () => {
    render(<ReplayPlayer result={result(1)} />);
    expect(fake.seekTo).toHaveBeenLastCalledWith(0);
    expect(fake.play).toHaveBeenCalled();
  });

  it("the scrubber follows the player's frame", () => {
    render(<ReplayPlayer result={result(1)} />);
    emitFrame(dayToFrame(ppoTl, 10) + 1);
    expect(screen.getByRole("slider", { name: "Replay day" })).toHaveAttribute("aria-valuenow", "11");
  });

  it("switching to Rule-based keeps the day", () => {
    render(<ReplayPlayer result={result(1)} />);
    emitFrame(dayToFrame(ppoTl, 10));
    fake.seekTo.mockClear();
    fireEvent.click(screen.getByRole("radio", { name: "Rule-based" }));
    // Day 10 is frame 130 on the PPO timeline (three clip holds) but 40 on the rule one.
    expect(dayToFrame(ppoTl, 10)).not.toBe(dayToFrame(ruleTl, 10));
    // It lands on the day's settled frame, so the gauges show day 11, not day 10.
    expect(fake.seekTo).toHaveBeenLastCalledWith(settledFrame(ruleTl, PAGE_TIMING, 10));
    expect(screen.getByRole("slider", { name: "Replay day" })).toHaveAttribute("aria-valuenow", "11");
  });

  it("arrow keys and Home/End seek by day", () => {
    render(<ReplayPlayer result={result(1)} />);
    const slider = screen.getByRole("slider", { name: "Replay day" });
    fireEvent.keyDown(slider, { key: "End" });
    expect(fake.seekTo).toHaveBeenLastCalledWith(settledFrame(ppoTl, PAGE_TIMING, 59));
    fireEvent.keyDown(slider, { key: "ArrowLeft" });
    expect(fake.seekTo).toHaveBeenLastCalledWith(settledFrame(ppoTl, PAGE_TIMING, 58));
    fireEvent.keyDown(slider, { key: "Home" });
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(fake.seekTo).toHaveBeenLastCalledWith(settledFrame(ppoTl, PAGE_TIMING, 1));
    expect(slider).toHaveAttribute("aria-valuenow", "2");
  });

  it("stops on day 60 when playback ends, and Play there starts over", () => {
    render(<ReplayPlayer result={result(1)} />);
    expect(fake.props.moveToBeginningWhenEnded).toBe(false);
    emit("play");
    expect(screen.getByRole("button", { name: "Pause replay" })).toBeInTheDocument();
    emitFrame(ppoTl.durationInFrames - 1);
    emit("ended");
    expect(screen.getByRole("slider", { name: "Replay day" })).toHaveAttribute("aria-valuenow", "60");
    const play = screen.getByRole("button", { name: "Play replay" });

    fake.seekTo.mockClear();
    fake.play.mockClear();
    fireEvent.click(play);
    expect(fake.seekTo).toHaveBeenLastCalledWith(0);
    expect(fake.play).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("slider", { name: "Replay day" })).toHaveAttribute("aria-valuenow", "1");
  });

  it("on wide screens the frame holds the caption and gauges", () => {
    stubViewport(false);
    render(<ReplayPlayer result={result(1)} />);
    expect((fake.props.inputProps as { layout: string }).layout).toBe("full");
    expect(screen.queryByRole("group", { name: "Today's state" })).toBeNull();
  });

  it("on phones the frame shows the stage only; caption and gauges follow the day below it", () => {
    stubViewport(true);
    render(<ReplayPlayer result={result(1)} />);
    expect((fake.props.inputProps as { layout: string }).layout).toBe("stage");
    const gauges = screen.getByRole("group", { name: "Today's state" });
    expect(gauges).toHaveTextContent("Adherence");
    expect(gauges).toHaveTextContent("80.00 kg");
    emitFrame(dayToFrame(ppoTl, 2)); // day 3 is a safety clip
    expect(screen.getByText(/would push the calorie target below the safe floor/)).toBeInTheDocument();
  });

  it("a new run resets to frame 0", () => {
    const { rerender } = render(<ReplayPlayer result={result(1)} />);
    emitFrame(dayToFrame(ppoTl, 20));
    fake.seekTo.mockClear();
    rerender(<ReplayPlayer result={result(2)} />);
    expect(fake.seekTo).toHaveBeenLastCalledWith(0);
    expect(screen.getByRole("slider", { name: "Replay day" })).toHaveAttribute("aria-valuenow", "1");
  });

  it("a seek lands on the day's settled frame: last base frame, or shield-up frame on a clip day", () => {
    render(<ReplayPlayer result={result(1)} />);
    const slider = screen.getByRole("slider", { name: "Replay day" });
    fireEvent.keyDown(slider, { key: "ArrowRight" }); // day 2
    expect(fake.seekTo).toHaveBeenLastCalledWith(dayToFrame(ppoTl, 1) + PAGE_TIMING.framesPerDay - 1);
    fireEvent.keyDown(slider, { key: "ArrowRight" }); // day 3, a safety clip
    const clip = settledFrame(ppoTl, PAGE_TIMING, 2);
    expect(clip).toBeGreaterThan(dayToFrame(ppoTl, 2) + PAGE_TIMING.framesPerDay - 1);
    expect(clip).toBeLessThan(dayToFrame(ppoTl, 3));
    expect(fake.seekTo).toHaveBeenLastCalledWith(clip);
  });

  it("passes reducedMotion=false and webgl=true by default", () => {
    stubViewport(false);
    render(<ReplayPlayer result={result(1)} />);
    const props = fake.props.inputProps as { reducedMotion: boolean; webgl: boolean };
    expect(props.reducedMotion).toBe(false);
    expect(props.webgl).toBe(true);
  });

  it("under prefers-reduced-motion it passes reducedMotion to the scene and does not autoplay", () => {
    stubViewport(false, true);
    render(<ReplayPlayer result={result(1)} />);
    expect((fake.props.inputProps as { reducedMotion: boolean }).reducedMotion).toBe(true);
    expect(fake.play).not.toHaveBeenCalled();
  });

  it("losing the replay's WebGL context switches the scene to its 2D stage", () => {
    render(<ReplayPlayer result={result(1)} />);
    const canvas = fake.container!.appendChild(document.createElement("canvas"));
    // webglcontextlost does not bubble; the player listens in the capture phase.
    act(() => {
      canvas.dispatchEvent(new Event("webglcontextlost", { cancelable: true }));
    });
    expect((fake.props.inputProps as { webgl: boolean }).webgl).toBe(false);
  });
});
