/** Port of src/lifestyle_rl/rewards/reward_functions.py. */
import { SafetyInfo } from "./safety";
import { Deltas, DynamicState, weightTrend7d } from "./transition";
import { GoalType, UserProfile } from "./profiles";

export interface RewardConfig {
  goalProgress: number;
  adherence: number;
  sleep: number;
  activity: number;
  recovery: number;
  unsafeActionPenalty: number;
  rapidChangePenalty: number;
  instabilityPenalty: number;
}

export const DEFAULT_REWARDS: RewardConfig = {
  goalProgress: 1.0,
  adherence: 0.8,
  sleep: 0.6,
  activity: 0.5,
  recovery: 0.7,
  unsafeActionPenalty: 1.5,
  rapidChangePenalty: 0.6,
  instabilityPenalty: 0.4,
};

/** "Good behaviour" ranges per goal (kg per 7 days). Not clinical targets. */
export const GOAL_WEIGHT_RANGE: Record<GoalType, [number, number]> = {
  maintenance: [-0.1, 0.1],
  general_wellness: [-0.2, 0.2],
  activity_consistency: [-0.3, 0.3],
  gradual_management: [-0.4, -0.05],
  performance_support: [-0.1, 0.2],
};

function bell(value: number, lo: number, hi: number, sigma: number): number {
  if (lo <= value && value <= hi) return 1.0;
  const d = Math.min(Math.abs(value - lo), Math.abs(value - hi));
  return Math.exp(-(d ** 2) / (2 * sigma ** 2));
}

export interface RewardComponents {
  goal_progress: number;
  adherence: number;
  sleep: number;
  activity: number;
  recovery: number;
  unsafe_action_pen: number;
  rapid_change_pen: number;
  instability_pen: number;
}

export function computeReward(
  s: DynamicState,
  p: UserProfile,
  d: Deltas,
  safety: SafetyInfo,
  cfg: RewardConfig = DEFAULT_REWARDS,
): { reward: number; components: RewardComponents } {
  const trend = weightTrend7d(s);
  const [lo, hi] = GOAL_WEIGHT_RANGE[p.goalType] ?? GOAL_WEIGHT_RANGE.general_wellness;
  const goalProgress = bell(trend, lo, hi, 0.4);

  const adherence = s.adherenceScore;
  const sleepScore = bell(s.sleepHours, 7.0, 8.5, 0.6);
  const activityScore = bell(
    s.steps,
    Math.max(p.activityBaselineSteps - 1500, 3000),
    p.activityBaselineSteps + 2500,
    2000,
  );
  const recovery = s.recoveryScore;

  const unsafe = safety.unsafeProposal ? 1.0 : 0.0;
  const changeMagnitude =
    Math.abs(d.calorie) / 150.0 + Math.abs(d.sleep) / 0.5 + Math.abs(d.steps) / 1500.0 + Math.abs(d.protein) / 20.0;
  const rapidChange = Math.max(0.0, changeMagnitude - 1.0);

  let instability = 0.0;
  const h = s.weightHistory;
  if (h.length >= 2) {
    const daily = Math.abs(h[h.length - 1] - h[h.length - 2]);
    instability = Math.max(0.0, daily - 0.15);
  }

  const components: RewardComponents = {
    goal_progress: cfg.goalProgress * goalProgress,
    adherence: cfg.adherence * adherence,
    sleep: cfg.sleep * sleepScore,
    activity: cfg.activity * activityScore,
    recovery: cfg.recovery * recovery,
    unsafe_action_pen: -cfg.unsafeActionPenalty * unsafe,
    rapid_change_pen: -cfg.rapidChangePenalty * rapidChange,
    instability_pen: -cfg.instabilityPenalty * instability,
  };
  // Same summation order as Python's sum(dict.values()).
  let reward = 0;
  for (const v of Object.values(components)) reward += v;
  return { reward, components };
}
