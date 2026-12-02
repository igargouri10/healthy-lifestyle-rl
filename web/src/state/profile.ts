import { GOAL_TYPES, PROFILE_LIBRARY, type GoalType, type UserProfile } from "../sim/profiles";

export interface AppParams {
  goal: GoalType;
  seed: number;
  autorun: boolean;
  embed: boolean;
}

export interface Range {
  min: number;
  max: number;
  step: number;
}

export const ATTRIBUTE_RANGES = {
  age: { min: 18, max: 70, step: 1 },
  heightCm: { min: 150, max: 200, step: 1 },
  initialWeightKg: { min: 45, max: 130, step: 0.5 },
  activityBaselineSteps: { min: 2000, max: 14000, step: 100 },
  sleepBaselineH: { min: 5.5, max: 9, step: 0.1 },
  seed: { min: 0, max: 999_999, step: 1 },
} as const satisfies Record<string, Range>;

const DEFAULT_GOAL: GoalType = "general_wellness";

function parseSeed(raw: string | null): number {
  if (raw === null || raw.trim() === "") return 0;
  const n = Number(raw);
  if (!Number.isFinite(n)) return 0;
  const { min, max } = ATTRIBUTE_RANGES.seed;
  return Math.min(max, Math.max(min, Math.trunc(n)));
}

export function parseParams(search: string): AppParams {
  const q = new URLSearchParams(search);
  const goalRaw = q.get("goal");
  const goal = (GOAL_TYPES as readonly string[]).includes(goalRaw ?? "")
    ? (goalRaw as GoalType)
    : DEFAULT_GOAL;
  return {
    goal,
    seed: parseSeed(q.get("seed")),
    autorun: q.get("autorun") === "1",
    embed: q.get("embed") === "1",
  };
}

export function profileFromPersona(goal: GoalType): UserProfile {
  return { ...PROFILE_LIBRARY[goal], name: "custom" };
}

function snap(value: number, { min, max, step }: Range): number {
  const v = Number.isFinite(value) ? value : min;
  const clamped = Math.min(max, Math.max(min, v));
  const snapped = min + Math.round((clamped - min) / step) * step;
  // Trim float noise (e.g. 7.000000000000001) before the final clamp.
  return Math.min(max, Math.max(min, Number(snapped.toFixed(6))));
}

export function clampProfile(p: UserProfile): UserProfile {
  return {
    ...p,
    age: snap(p.age, ATTRIBUTE_RANGES.age),
    heightCm: snap(p.heightCm, ATTRIBUTE_RANGES.heightCm),
    initialWeightKg: snap(p.initialWeightKg, ATTRIBUTE_RANGES.initialWeightKg),
    activityBaselineSteps: snap(p.activityBaselineSteps, ATTRIBUTE_RANGES.activityBaselineSteps),
    sleepBaselineH: snap(p.sleepBaselineH, ATTRIBUTE_RANGES.sleepBaselineH),
  };
}
