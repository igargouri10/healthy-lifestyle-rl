// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PROFILE_LIBRARY, type UserProfile } from "../../src/sim/profiles";

// The mocked policy always holds (action 0). The first act() call of the
// test can be held back on a gate so the first run finishes after the second.
const mock = vi.hoisted(() => ({
  load: vi.fn(),
  gate: null as Promise<void> | null,
}));

vi.mock("../../src/policy/onnxPolicy", () => ({
  OnnxPolicy: { load: mock.load },
}));

import { useRun } from "../../src/state/useRun";

const fakePolicy = {
  act: async () => {
    const g = mock.gate;
    mock.gate = null;
    if (g) await g;
    return { action: 0, probs: [0.9, 0.1, 0, 0, 0, 0, 0, 0] };
  },
};

const profileA: UserProfile = { ...PROFILE_LIBRARY.general_wellness, name: "custom", initialWeightKg: 70 };
const profileB: UserProfile = { ...PROFILE_LIBRARY.general_wellness, name: "custom", initialWeightKg: 95 };

beforeEach(() => {
  mock.load.mockReset();
  mock.gate = null;
});
afterEach(cleanup);

describe("useRun", () => {
  it("loads the model, then runs both policies", async () => {
    mock.load.mockResolvedValue(fakePolicy);
    const { result } = renderHook(() => useRun());
    expect(result.current.status).toBe("loading-model");
    await waitFor(() => expect(result.current.status).toBe("ready"));
    act(() => result.current.run(profileA, 3));
    await waitFor(() => expect(result.current.status).toBe("done"));
    const r = result.current.result!;
    expect(r.ppo.days).toHaveLength(60);
    expect(r.rule.days).toHaveLength(60);
    expect(r.ppo.days[0].confidence).toBeCloseTo(0.9);
    expect(r.ppo.startWeightKg).toBe(70);
  });

  it("keeps only the latest run when two runs overlap", async () => {
    mock.load.mockResolvedValue(fakePolicy);
    const seen: (number | undefined)[] = [];
    const { result } = renderHook(() => {
      const r = useRun();
      seen.push(r.result?.runId);
      return r;
    });
    await waitFor(() => expect(result.current.status).toBe("ready"));

    let release!: () => void;
    mock.gate = new Promise<void>((r) => (release = r));
    act(() => result.current.run(profileA, 1)); // held on the gate inside day 1
    act(() => result.current.run(profileB, 2)); // waits for the first to stop
    expect(result.current.status).toBe("running");

    // The first run finishes its day 1, sees it is stale, stops; then run 2 goes.
    await act(async () => release());
    await waitFor(() => expect(result.current.status).toBe("done"));
    expect(result.current.result!.runId).toBe(2);
    expect(result.current.result!.ppo.startWeightKg).toBe(95);
    expect(seen).not.toContain(1);
  });

  it("never calls the policy for two runs at once", async () => {
    let inFlight = 0;
    let overlapped = false;
    mock.load.mockResolvedValue({
      act: async () => {
        if (inFlight > 0) {
          overlapped = true;
          throw new Error("InferenceSession.run called while another run was in flight");
        }
        inFlight++;
        await new Promise((r) => setTimeout(r, 0));
        inFlight--;
        return { action: 0, probs: [1, 0, 0, 0, 0, 0, 0, 0] };
      },
    });
    const { result } = renderHook(() => useRun());
    await waitFor(() => expect(result.current.status).toBe("ready"));
    act(() => {
      result.current.run(profileA, 1);
      result.current.run(profileB, 2);
      result.current.run(profileA, 3);
    });
    await waitFor(() => expect(result.current.status).not.toBe("running"), { timeout: 3000 });
    expect(overlapped).toBe(false);
    expect(result.current.status).toBe("done");
    expect(result.current.result!.runId).toBe(3);
  });

  it("reports a readable error when the model fails to load, and run is a no-op", async () => {
    mock.load.mockRejectedValue(new Error("Could not download the policy model."));
    const { result } = renderHook(() => useRun());
    await waitFor(() => expect(result.current.status).toBe("error"));
    expect(result.current.error).toMatch(/Could not download the policy model\./);
    act(() => result.current.run(profileA, 0));
    expect(result.current.status).toBe("error");
    expect(result.current.result).toBeUndefined();
  });
});
