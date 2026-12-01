/** Runs one 60-day episode for a policy and records what the UI needs. */
import { HealthyLifestyleEnv, StepInfo } from "./sim/env";
import { UserProfile } from "./sim/profiles";

export interface DayRecord {
  day: number; // 1-based
  action: number;
  actionMeaning: string;
  intervention: boolean;
  unsafe: boolean;
  clipped: string[];
  reward: number;
  weightKg: number;
  sleepH: number;
  steps: number;
  adherence: number;
  recovery: number;
  calorieTarget: number;
  confidence?: number; // PPO only: softmax prob of chosen action
}

export interface EpisodeResult {
  policy: string;
  days: DayRecord[];
  totalReward: number;
  interventions: number;
  startWeightKg: number;
}

export type ActFn = (obs: Float32Array, info: StepInfo) => Promise<{ action: number; confidence?: number }>;

export async function runEpisode(policy: string, profile: UserProfile, seed: number, act: ActFn): Promise<EpisodeResult> {
  const env = new HealthyLifestyleEnv();
  let { obs, info } = env.reset(seed, { profile });
  const days: DayRecord[] = [];
  let total = 0;
  let done = false;
  while (!done) {
    const { action, confidence } = await act(obs, info);
    const out = env.step(action);
    obs = out.obs;
    info = out.info;
    total += out.reward;
    days.push({
      day: env.state.dayIndex,
      action,
      actionMeaning: out.info.actionMeaning,
      intervention: out.info.safetyInterventionApplied,
      unsafe: out.info.unsafeProposal,
      clipped: out.info.clippedComponents,
      reward: out.reward,
      weightKg: out.info.currentWeightKg,
      sleepH: out.info.sleepHours,
      steps: out.info.steps,
      adherence: out.info.adherenceScore,
      recovery: out.info.recoveryScore,
      calorieTarget: out.info.calorieTarget,
      confidence,
    });
    done = out.terminated || out.truncated;
  }
  return {
    policy,
    days,
    totalReward: total,
    interventions: days.filter((d) => d.intervention).length,
    startWeightKg: profile.initialWeightKg,
  };
}
