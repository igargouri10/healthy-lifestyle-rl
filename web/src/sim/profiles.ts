/**
 * Port of src/lifestyle_rl/simulation/user_profiles.py.
 * Simulated personas for RL experimentation only. Not medical guidance.
 */
import { NumpyGenerator } from "./rng";
import { clip } from "./numeric";

export const GOAL_TYPES = [
  "maintenance",
  "general_wellness",
  "activity_consistency",
  "gradual_management",
  "performance_support",
] as const;
export type GoalType = (typeof GOAL_TYPES)[number];

export interface UserProfile {
  name: string;
  age: number;
  sexCode: 0 | 1; // used only for the BMR formula
  heightCm: number;
  initialWeightKg: number;
  goalType: GoalType;
  activityBaselineSteps: number;
  sleepBaselineH: number;
}

/** Mifflin-St Jeor estimate (kcal/day). Educational simulation only. */
export function basalMetabolicRate(p: UserProfile): number {
  const s = p.sexCode === 1 ? 5 : -161;
  return 10 * p.initialWeightKg + 6.25 * p.heightCm - 5 * p.age + s;
}

export function maintenanceCalories(p: UserProfile, activityFactor = 1.4): number {
  return basalMetabolicRate(p) * activityFactor;
}

export const PROFILE_LIBRARY: Record<GoalType, UserProfile> = {
  maintenance: {
    name: "maintenance", age: 34, sexCode: 1, heightCm: 178, initialWeightKg: 76.0,
    goalType: "maintenance", activityBaselineSteps: 7000, sleepBaselineH: 7.5,
  },
  general_wellness: {
    name: "general_wellness", age: 29, sexCode: 0, heightCm: 165, initialWeightKg: 64.0,
    goalType: "general_wellness", activityBaselineSteps: 5500, sleepBaselineH: 7.0,
  },
  activity_consistency: {
    name: "activity_consistency", age: 42, sexCode: 1, heightCm: 182, initialWeightKg: 85.0,
    goalType: "activity_consistency", activityBaselineSteps: 4500, sleepBaselineH: 6.8,
  },
  gradual_management: {
    name: "gradual_management", age: 47, sexCode: 0, heightCm: 170, initialWeightKg: 82.0,
    goalType: "gradual_management", activityBaselineSteps: 5000, sleepBaselineH: 7.0,
  },
  performance_support: {
    name: "performance_support", age: 26, sexCode: 1, heightCm: 176, initialWeightKg: 72.0,
    goalType: "performance_support", activityBaselineSteps: 9000, sleepBaselineH: 8.0,
  },
};

/**
 * Port of sample_profile(rng, name, jitter). Draw order matches Python's
 * keyword-argument evaluation order so the RNG streams stay aligned.
 */
export function sampleProfile(rng: NumpyGenerator, name: GoalType, jitter = true): UserProfile {
  const base = PROFILE_LIBRARY[name];
  if (!jitter) return { ...base };
  const age = Math.trunc(clip(base.age + rng.integers(-3, 4), 18, 70));
  const heightCm = clip(base.heightCm + rng.normal(0, 2.0), 150, 200);
  const initialWeightKg = clip(base.initialWeightKg + rng.normal(0, 2.5), 45, 130);
  const activityBaselineSteps = Math.trunc(
    clip(base.activityBaselineSteps + rng.integers(-700, 700), 2000, 14000),
  );
  const sleepBaselineH = clip(base.sleepBaselineH + rng.normal(0, 0.3), 5.5, 9.0);
  return {
    name: base.name, age, sexCode: base.sexCode, heightCm, initialWeightKg,
    goalType: base.goalType, activityBaselineSteps, sleepBaselineH,
  };
}
