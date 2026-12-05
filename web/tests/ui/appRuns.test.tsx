// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AppParams } from "../../src/state/profile";

// A controllable stand-in for useRun: the test sets status/result and watches run().
const runState = vi.hoisted(() => ({
  run: vi.fn(),
  status: "loading-model" as string,
  result: undefined as unknown,
}));
vi.mock("../../src/state/useRun", () => ({
  useRun: () => ({ run: runState.run, status: runState.status, result: runState.result }),
}));

// A minimal Dashboard: buttons that change an input and start a run.
vi.mock("../../src/pages/Dashboard", () => ({
  default: (p: {
    profile: { age: number };
    seed: number;
    onProfileChange: (x: unknown) => void;
    onSeedChange: (n: number) => void;
    onRun: () => void;
    profileResult?: unknown;
  }) => (
    <>
      <output>{p.profileResult ? "markers" : "no markers"}</output>
      <button onClick={() => p.onProfileChange({ ...p.profile, age: p.profile.age + 1 })}>older</button>
      <button onClick={() => p.onSeedChange(p.seed + 1)}>next seed</button>
      <button onClick={p.onRun}>run</button>
    </>
  ),
}));

import { App } from "../../src/App";

const base: AppParams = { goal: "general_wellness", seed: 0, autorun: false, embed: false };

beforeEach(() => {
  vi.useFakeTimers();
  runState.run.mockClear();
  runState.status = "loading-model";
  runState.result = undefined;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("App runs", () => {
  it("?autorun=1 runs once, when the model is ready", () => {
    const { rerender } = render(<App params={{ ...base, autorun: true }} />);
    expect(runState.run).not.toHaveBeenCalled();
    runState.status = "ready";
    rerender(<App params={{ ...base, autorun: true }} />);
    expect(runState.run).toHaveBeenCalledTimes(1);
    expect(runState.run).toHaveBeenLastCalledWith(expect.objectContaining({ goalType: "general_wellness" }), 0);
    runState.status = "running";
    rerender(<App params={{ ...base, autorun: true }} />);
    runState.status = "ready";
    rerender(<App params={{ ...base, autorun: true }} />);
    expect(runState.run).toHaveBeenCalledTimes(1);
  });

  it("does not run on an input change before any run", () => {
    runState.status = "ready";
    render(<App params={base} />);
    fireEvent.click(screen.getByText("older"));
    act(() => vi.advanceTimersByTime(1000));
    expect(runState.run).not.toHaveBeenCalled();
  });

  it("an input change after a result reruns once, debounced", () => {
    runState.status = "done";
    runState.result = { runId: 1 };
    render(<App params={base} />);
    fireEvent.click(screen.getByText("older"));
    fireEvent.click(screen.getByText("older"));
    fireEvent.click(screen.getByText("next seed"));
    act(() => vi.advanceTimersByTime(299));
    expect(runState.run).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(runState.run).toHaveBeenCalledTimes(1);
    expect(runState.run).toHaveBeenLastCalledWith(expect.objectContaining({ age: expect.any(Number) }), 1);
  });

  it("an input change during the first run (no result yet) reruns with the new input", () => {
    runState.status = "ready";
    const { rerender } = render(<App params={base} />);
    fireEvent.click(screen.getByText("run"));
    expect(runState.run).toHaveBeenCalledTimes(1);
    runState.status = "running";
    rerender(<App params={base} />);
    fireEvent.click(screen.getByText("next seed"));
    act(() => vi.advanceTimersByTime(300));
    expect(runState.run).toHaveBeenCalledTimes(2);
    expect(runState.run).toHaveBeenLastCalledWith(expect.anything(), 1);
  });

  it("an input change during the autorun's first run reruns too", () => {
    runState.status = "ready";
    render(<App params={{ ...base, autorun: true }} />);
    expect(runState.run).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText("next seed"));
    act(() => vi.advanceTimersByTime(300));
    expect(runState.run).toHaveBeenCalledTimes(2);
  });

  it("passes the result to the profile panel only while the inputs match the run that made it", () => {
    runState.status = "ready";
    const { rerender } = render(<App params={base} />);
    expect(screen.getByRole("status")).toHaveTextContent("no markers");
    fireEvent.click(screen.getByText("run"));
    runState.status = "done";
    runState.result = { runId: 1 };
    rerender(<App params={base} />);
    expect(screen.getByRole("status")).toHaveTextContent("markers");
    expect(screen.getByRole("status")).not.toHaveTextContent("no markers");
    // An input change hides the markers until the rerun's result arrives.
    fireEvent.click(screen.getByText("older"));
    expect(screen.getByRole("status")).toHaveTextContent("no markers");
    act(() => vi.advanceTimersByTime(300));
    expect(runState.run).toHaveBeenCalledTimes(2);
    expect(screen.getByRole("status")).toHaveTextContent("no markers");
    runState.result = { runId: 2 };
    rerender(<App params={base} />);
    expect(screen.getByRole("status")).not.toHaveTextContent("no markers");
  });
});
