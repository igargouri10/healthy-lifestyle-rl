/**
 * Port of src/lifestyle_rl/simulation/transition_model.py.
 * A transparent, stochastic teaching simulator. Not a medical model.
 */
import { NumpyGenerator } from "./rng";
import { clip, roundHalfEven } from "./numeric";
import { UserProfile, maintenanceCalories } from "./profiles";

export interface Deltas {
  calorie: number; // kcal
  sleep: number; // hours
  steps: number; // integer steps
  protein: number; // grams
}

export const zeroDeltas = (): Deltas => ({ calorie: 0, sleep: 0, steps: 0, protein: 0 });

export interface DynamicState {
  calorieTarget: number;
  sleepTargetH: number;
  stepTarget: number;
  proteinTargetG: number;
  currentWeightKg: number;
  weightHistory: number[]; // deque(maxlen=7)
  actualCalorieIntake: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  sleepHours: number;
  steps: number;
  trainingLoad: number;
  recoveryScore: number;
  energyScore: number;
  adherenceScore: number;
  dayIndex: number;
}

const HISTORY_LEN = 7;
const KCAL_PER_KG = 7700.0;
const MAX_ADHERENCE_DROP = 0.08;

export function weightTrend7d(s: DynamicState): number {
  if (s.weightHistory.length < 2) return 0.0;
  return s.weightHistory[s.weightHistory.length - 1] - s.weightHistory[0];
}

function pushHistory(s: DynamicState, w: number): void {
  s.weightHistory.push(w);
  if (s.weightHistory.length > HISTORY_LEN) s.weightHistory.shift();
}

export function initState(profile: UserProfile): DynamicState {
  const maintenance = maintenanceCalories(profile);
  const protein = roundHalfEven(profile.initialWeightKg * 1.4);
  const s: DynamicState = {
    calorieTarget: roundHalfEven(maintenance / 50) * 50,
    sleepTargetH: profile.sleepBaselineH,
    stepTarget: profile.activityBaselineSteps,
    proteinTargetG: protein,
    currentWeightKg: profile.initialWeightKg,
    weightHistory: [],
    actualCalorieIntake: maintenance,
    proteinG: protein,
    carbsG: (maintenance * 0.5) / 4,
    fatG: (maintenance * 0.3) / 9,
    sleepHours: profile.sleepBaselineH,
    steps: profile.activityBaselineSteps,
    trainingLoad: 0.5,
    recoveryScore: 0.7,
    energyScore: 0.7,
    adherenceScore: 0.8,
    dayIndex: 0,
  };
  pushHistory(s, s.currentWeightKg);
  return s;
}

/** Apply safety-clipped target adjustments, then simulate one day (mutates state). */
export function stepDay(s: DynamicState, profile: UserProfile, d: Deltas, rng: NumpyGenerator): DynamicState {
  // 1) Update targets
  s.calorieTarget += d.calorie;
  s.sleepTargetH += d.sleep;
  s.stepTarget += d.steps;
  s.proteinTargetG += d.protein;

  // 2) Adherence penalty for large jumps
  const changeMagnitude =
    Math.abs(d.calorie) / 100.0 + Math.abs(d.sleep) * 1.0 + Math.abs(d.steps) / 1000.0 + Math.abs(d.protein) / 30.0;
  const adherenceDrop = Math.min(MAX_ADHERENCE_DROP, 0.02 * changeMagnitude);
  s.adherenceScore = clip(s.adherenceScore - adherenceDrop + rng.normal(0.01, 0.015), 0.0, 1.0);

  // 3) Realized day
  const eff = 0.5 + 0.5 * s.adherenceScore;
  s.actualCalorieIntake = clip(s.calorieTarget + rng.normal(0, 80) * (2 - eff), 900, 5000);
  s.proteinG = clip(s.proteinTargetG + rng.normal(0, 8) * (2 - eff), 30, 300);
  const remainingKcal = Math.max(s.actualCalorieIntake - 4 * s.proteinG, 600.0);
  const carbFraction = clip(0.55 + rng.normal(0, 0.03), 0.35, 0.7);
  s.carbsG = (remainingKcal * carbFraction) / 4.0;
  s.fatG = (remainingKcal * (1 - carbFraction)) / 9.0;

  s.sleepHours = clip(s.sleepTargetH + rng.normal(0, 0.4) * (2 - eff), 3.5, 11.0);
  s.steps = Math.trunc(clip(s.stepTarget + rng.normal(0, 800) * (2 - eff), 0, 25000));

  // 4) Training load
  const loadToday = clip(s.steps / 12000.0, 0, 1.2);
  s.trainingLoad = 0.7 * s.trainingLoad + 0.3 * loadToday;

  // 5) Recovery
  const sleepScore = clip((s.sleepHours - 5.0) / 3.5, 0, 1);
  const loadPenalty = Math.max(0.0, s.trainingLoad - 0.85) * 0.6;
  s.recoveryScore = clip(0.7 * sleepScore + 0.3 * (1 - loadPenalty) + rng.normal(0, 0.03), 0.0, 1.0);

  // 6) Energy
  const maintenance = maintenanceCalories(profile);
  const intakeRatio = s.actualCalorieIntake / Math.max(maintenance, 1.0);
  const energyFromIntake = 1 - Math.min(1.0, Math.abs(intakeRatio - 1.0) * 1.4);
  s.energyScore = clip(0.55 * s.recoveryScore + 0.45 * energyFromIntake + rng.normal(0, 0.03), 0.0, 1.0);

  // 7) Weight from calorie balance
  const balance = s.actualCalorieIntake - maintenance - 0.04 * s.steps;
  const dw = balance / KCAL_PER_KG;
  s.currentWeightKg = clip(s.currentWeightKg + dw, 35.0, 200.0);
  pushHistory(s, s.currentWeightKg);

  // 8) Tick
  s.dayIndex += 1;
  return s;
}
