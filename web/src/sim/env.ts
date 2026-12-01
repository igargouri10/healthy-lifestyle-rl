/**
 * Port of src/lifestyle_rl/envs/healthy_lifestyle_env.py (Gymnasium API shape).
 * Simulation only. Does not give medical advice.
 */
import { NumpyGenerator } from "./rng";
import { clip } from "./numeric";
import { GoalType, UserProfile, sampleProfile } from "./profiles";
import { DynamicState, initState, stepDay, weightTrend7d } from "./transition";
import { ACTION_MEANINGS, N_ACTIONS, SafetyConfig, SafetyInfo, applySafety, DEFAULT_SAFETY } from "./safety";
import { DEFAULT_REWARDS, RewardComponents, RewardConfig, computeReward } from "./rewards";

export const OBS_DIM = 18;
export const EPISODE_DAYS = 60;

const GOAL_INDEX: Record<GoalType, number> = {
  maintenance: 0,
  general_wellness: 1,
  activity_consistency: 2,
  gradual_management: 3,
  performance_support: 4,
};

export interface StepInfo {
  rawAction: number;
  safeAction: number;
  safetyInterventionApplied: boolean;
  unsafeProposal: boolean;
  clippedComponents: string[];
  actionMeaning: string;
  currentWeightKg: number;
  weightTrend7d: number;
  adherenceScore: number;
  recoveryScore: number;
  energyScore: number;
  calorieTarget: number;
  sleepHours: number;
  steps: number;
  rewardComponents: RewardComponents | Record<string, never>;
  reward?: number;
}

export interface ResetOptions {
  /** Library persona to sample (with optional jitter), as in Python. */
  profileName?: GoalType;
  jitterProfile?: boolean;
  /** Web-only: use this exact profile instead of sampling one (no RNG draws). */
  profile?: UserProfile;
}

export class HealthyLifestyleEnv {
  readonly episodeDays: number;
  profile!: UserProfile;
  state!: DynamicState;
  private rng: NumpyGenerator;

  constructor(
    private readonly safetyCfg: SafetyConfig = DEFAULT_SAFETY,
    private readonly rewardCfg: RewardConfig = DEFAULT_REWARDS,
    episodeDays = EPISODE_DAYS,
  ) {
    this.episodeDays = episodeDays;
    this.rng = new NumpyGenerator(0);
  }

  reset(seed: number, options: ResetOptions = {}): { obs: Float32Array; info: StepInfo } {
    this.rng = new NumpyGenerator(seed);
    if (options.profile) {
      this.profile = { ...options.profile };
    } else {
      this.profile = sampleProfile(this.rng, options.profileName ?? "general_wellness", options.jitterProfile ?? true);
    }
    this.state = initState(this.profile);
    return { obs: this.observation(), info: this.buildInfo(0, null, null) };
  }

  step(action: number): { obs: Float32Array; reward: number; terminated: boolean; truncated: boolean; info: StepInfo } {
    if (!Number.isInteger(action) || action < 0 || action >= N_ACTIONS) {
      throw new Error(`Invalid action ${action}`);
    }
    const { deltas, info: safety } = applySafety(this.state, action, this.state.currentWeightKg, this.safetyCfg);
    stepDay(this.state, this.profile, deltas, this.rng);
    const { reward, components } = computeReward(this.state, this.profile, deltas, safety, this.rewardCfg);
    const truncated = this.state.dayIndex >= this.episodeDays;
    const info = this.buildInfo(action, safety, components);
    info.reward = reward;
    return { obs: this.observation(), reward, terminated: false, truncated, info };
  }

  observation(): Float32Array {
    const p = this.profile;
    const s = this.state;
    const raw = [
      (p.age - 35) / 20.0,
      p.sexCode,
      (p.heightCm - 170) / 20.0,
      (p.initialWeightKg - 75) / 25.0,
      (GOAL_INDEX[p.goalType] ?? 1) / 4.0,
      (s.currentWeightKg - p.initialWeightKg) / 10.0,
      clip(weightTrend7d(s) / 1.0, -2.0, 2.0),
      (s.calorieTarget - 2200) / 800.0,
      (s.actualCalorieIntake - 2200) / 800.0,
      (s.proteinG - 100) / 60.0,
      (s.carbsG - 250) / 150.0,
      (s.fatG - 70) / 40.0,
      (s.sleepHours - 7.5) / 1.5,
      (s.steps - 7000) / 4000.0,
      s.recoveryScore,
      s.adherenceScore,
      s.energyScore,
      s.dayIndex / Math.max(this.episodeDays, 1),
    ];
    const out = new Float32Array(OBS_DIM);
    for (let i = 0; i < OBS_DIM; i++) out[i] = clip(Math.fround(raw[i]), -2.0, 2.0);
    return out;
  }

  private buildInfo(action: number, safety: SafetyInfo | null, components: RewardComponents | null): StepInfo {
    const s = this.state;
    return {
      rawAction: safety?.rawAction ?? action,
      safeAction: safety?.safeAction ?? action,
      safetyInterventionApplied: safety?.safetyInterventionApplied ?? false,
      unsafeProposal: safety?.unsafeProposal ?? false,
      clippedComponents: safety?.clippedComponents ?? [],
      actionMeaning: ACTION_MEANINGS[action] ?? "?",
      currentWeightKg: s.currentWeightKg,
      weightTrend7d: weightTrend7d(s),
      adherenceScore: s.adherenceScore,
      recoveryScore: s.recoveryScore,
      energyScore: s.energyScore,
      calorieTarget: s.calorieTarget,
      sleepHours: s.sleepHours,
      steps: s.steps,
      rewardComponents: components ?? {},
    };
  }
}
