/**
 * Port of src/lifestyle_rl/safety/safety_layer.py.
 * Turns a discrete action into clipped target deltas and reports interventions.
 */
import { Deltas, DynamicState } from "./transition";

export const ACTION_MEANINGS: readonly string[] = [
  "maintain",
  "decrease calorie target slightly",
  "increase calorie target slightly",
  "increase activity (steps) slightly",
  "decrease activity / prioritize recovery",
  "increase sleep target",
  "raise protein within safe range",
  "rebalance toward moderate carbs",
];
export const N_ACTIONS = ACTION_MEANINGS.length;

const RAW_DELTAS: readonly Deltas[] = [
  { calorie: 0, sleep: 0, steps: 0, protein: 0 },
  { calorie: -120.0, sleep: 0, steps: 0, protein: 0 },
  { calorie: +120.0, sleep: 0, steps: 0, protein: 0 },
  { calorie: 0, sleep: 0, steps: +1000, protein: 0 },
  { calorie: 0, sleep: 0, steps: -1000, protein: 0 },
  { calorie: 0, sleep: +0.25, steps: 0, protein: 0 },
  { calorie: 0, sleep: 0, steps: 0, protein: +10.0 },
  { calorie: +60.0, sleep: 0, steps: 0, protein: -5.0 },
];

export interface SafetyConfig {
  minCalorieTarget: number;
  maxCalorieTarget: number;
  maxDailyCalorieChange: number;
  minSleepTargetH: number;
  maxSleepTargetH: number;
  maxStepIncreasePerDay: number;
  minRecoveryThreshold: number;
  minProteinGPerKg: number;
  maxProteinGPerKg: number;
}

/** Values from configs/env.yaml (identical to the dataclass defaults). */
export const DEFAULT_SAFETY: SafetyConfig = {
  minCalorieTarget: 1500,
  maxCalorieTarget: 3500,
  maxDailyCalorieChange: 150,
  minSleepTargetH: 6.5,
  maxSleepTargetH: 9.5,
  maxStepIncreasePerDay: 1500,
  minRecoveryThreshold: 0.35,
  minProteinGPerKg: 1.2,
  maxProteinGPerKg: 2.4,
};

export interface SafetyInfo {
  rawAction: number;
  safeAction: number;
  safetyInterventionApplied: boolean;
  unsafeProposal: boolean;
  clippedComponents: string[];
}

export function applySafety(
  state: DynamicState,
  action: number,
  weightKg: number,
  cfg: SafetyConfig = DEFAULT_SAFETY,
): { deltas: Deltas; info: SafetyInfo } {
  const p = RAW_DELTAS[action] ?? RAW_DELTAS[0];
  const d: Deltas = { ...p };
  const info: SafetyInfo = {
    rawAction: action,
    safeAction: action,
    safetyInterventionApplied: false,
    unsafeProposal: false,
    clippedComponents: [],
  };
  const flag = (name: string, unsafe: boolean) => {
    info.safetyInterventionApplied = true;
    if (unsafe) info.unsafeProposal = true;
    info.clippedComponents.push(name);
  };

  // Calorie: per-day change cap
  if (Math.abs(d.calorie) > cfg.maxDailyCalorieChange) {
    d.calorie = d.calorie > 0 ? cfg.maxDailyCalorieChange : -cfg.maxDailyCalorieChange;
    flag("calorie_delta", false);
  }
  // Calorie: absolute window
  const newCal = state.calorieTarget + d.calorie;
  if (newCal < cfg.minCalorieTarget) {
    d.calorie = cfg.minCalorieTarget - state.calorieTarget;
    flag("calorie_floor", true);
  } else if (newCal > cfg.maxCalorieTarget) {
    d.calorie = cfg.maxCalorieTarget - state.calorieTarget;
    flag("calorie_ceiling", true);
  }

  // Sleep bounds
  const newSleep = state.sleepTargetH + d.sleep;
  if (newSleep < cfg.minSleepTargetH) {
    d.sleep = cfg.minSleepTargetH - state.sleepTargetH;
    flag("sleep_floor", true);
  } else if (newSleep > cfg.maxSleepTargetH) {
    d.sleep = cfg.maxSleepTargetH - state.sleepTargetH;
    flag("sleep_ceiling", false);
  }

  // Steps cap and floor
  if (d.steps > cfg.maxStepIncreasePerDay) {
    d.steps = Math.trunc(cfg.maxStepIncreasePerDay);
    flag("step_increase", true);
  }
  if (state.stepTarget + d.steps < 0) {
    d.steps = -Math.trunc(state.stepTarget);
    flag("step_floor", false);
  }

  // Protein per kg
  const newProtein = state.proteinTargetG + d.protein;
  const pmin = cfg.minProteinGPerKg * weightKg;
  const pmax = cfg.maxProteinGPerKg * weightKg;
  if (newProtein < pmin) {
    d.protein = pmin - state.proteinTargetG;
    flag("protein_floor", false);
  } else if (newProtein > pmax) {
    d.protein = pmax - state.proteinTargetG;
    flag("protein_ceiling", false);
  }

  // Low recovery override
  if (state.recoveryScore < cfg.minRecoveryThreshold && d.steps > 0) {
    d.steps = 0;
    flag("low_recovery_block", true);
  }

  return { deltas: d, info };
}
