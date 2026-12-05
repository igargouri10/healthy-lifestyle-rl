/**
 * Loads the PPO policy once and runs one 60-day episode for PPO and for the
 * rule-based baseline from the same seed. The ONNX runtime, the simulator
 * and the baseline are imported lazily so they stay out of the entry chunk.
 *
 * Every run gets a new runId. Runs never overlap: the policy's single ORT
 * InferenceSession is not called concurrently. A new run waits for the
 * previous one to settle, and a run whose runId is stale stops before its
 * next day. A result from a stale run is dropped, so a fast second click or an
 * input change never shows stale results.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { EpisodeResult } from "../rollout";
import type { UserProfile } from "../sim/profiles";

export type RunStatus = "loading-model" | "ready" | "running" | "done" | "error";

export interface RunResult {
  runId: number;
  ppo: EpisodeResult;
  rule: EpisodeResult;
}

export interface RunState {
  status: RunStatus;
  error?: string;
  result?: RunResult;
  run: (profile: UserProfile, seed: number) => void;
}

function message(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

async function loadEngine() {
  const [{ OnnxPolicy }, { runEpisode }, { RuleBasedPolicy }] = await Promise.all([
    import("../policy/onnxPolicy"),
    import("../rollout"),
    import("../sim/baselines"),
  ]);
  const policy = await OnnxPolicy.load(import.meta.env.BASE_URL);
  return { policy, runEpisode, RuleBasedPolicy };
}

type Engine = Awaited<ReturnType<typeof loadEngine>>;

/** Thrown between days to stop a run that a newer run replaced. */
class StaleRun extends Error {}

async function runBoth(
  { policy, runEpisode, RuleBasedPolicy }: Engine,
  profile: UserProfile,
  seed: number,
  isStale: () => boolean,
) {
  const ppo = await runEpisode("ppo", profile, seed, async (obs) => {
    if (isStale()) throw new StaleRun();
    const { action, probs } = await policy.act(obs);
    return { action, confidence: probs[action] };
  });
  const rulePolicy = new RuleBasedPolicy();
  const rule = await runEpisode("rule_based", profile, seed, async (obs, info) => {
    if (isStale()) throw new StaleRun();
    return { action: rulePolicy.act(obs, info) };
  });
  return { ppo, rule };
}

export function useRun(): RunState {
  const [state, setState] = useState<Omit<RunState, "run">>({ status: "loading-model" });
  const engineRef = useRef<Engine | null>(null);
  const latestRun = useRef(0);
  /** Settles (never rejects) when the most recently started run is finished. */
  const lastSettled = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let live = true;
    loadEngine()
      .then((engine) => {
        if (!live) return;
        engineRef.current = engine;
        setState((s) => ({ ...s, status: "ready" }));
      })
      .catch((err: unknown) => {
        if (!live) return;
        setState({ status: "error", error: `Could not load the policy model: ${message(err)}` });
      });
    return () => {
      live = false;
    };
  }, []);

  const run = useCallback((profile: UserProfile, seed: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    const runId = ++latestRun.current;
    const isStale = () => runId !== latestRun.current;
    setState((s) => ({ ...s, status: "running", error: undefined }));
    const work = lastSettled.current.then(() => (isStale() ? null : runBoth(engine, profile, seed, isStale)));
    lastSettled.current = work.then(
      () => undefined,
      () => undefined,
    );
    work.then(
      (out) => {
        if (!out || isStale()) return;
        setState({ status: "done", result: { runId, ppo: out.ppo, rule: out.rule } });
      },
      (err: unknown) => {
        if (isStale()) return;
        setState((s) => ({ ...s, status: "error", error: `The simulation failed: ${message(err)}` }));
      },
    );
  }, []);

  return { ...state, run };
}
