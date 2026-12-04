/**
 * Pure pose functions for the 3D objects. No state, no clocks: the page feeds
 * spring-smoothed values and the Remotion video feeds frame-driven values.
 * Angles in radians, lengths in three.js units, every input clamped to its
 * attribute range.
 */
import { clip } from "../sim/numeric";
import type { GoalType } from "../sim/profiles";
import { GOAL_WEIGHT_RANGE } from "../sim/rewards";
import { ATTRIBUTE_RANGES } from "../state/profile";

const lerp = (a: number, b: number, t: number): number => a * (1 - t) + b * t;

/** Linear map of x from [lo, hi] onto [outLo, outHi], x clamped first. */
function mapRange(x: number, lo: number, hi: number, outLo: number, outHi: number): number {
  return lerp(outLo, outHi, (clip(x, lo, hi) - lo) / (hi - lo));
}

/** Calendar page rotation about X: 0 to -pi/2 to 0 when the age changed. */
export function calendarFlip(prevAge: number, age: number, t: number): number {
  const { min, max } = ATTRIBUTE_RANGES.age;
  if (clip(prevAge, min, max) === clip(age, min, max)) return 0;
  return -(Math.PI / 2) * Math.sin(Math.PI * clip(t, 0, 1)) + 0;
}

/** Selected figure faces front and grows; unselected turns away and shrinks. */
export function figureTurn(selected: boolean, t: number): { rotY: number; scale: number } {
  const u = clip(t, 0, 1);
  const from = selected ? { rotY: Math.PI / 3, scale: 0.9 } : { rotY: 0, scale: 1.08 };
  const to = selected ? { rotY: 0, scale: 1.08 } : { rotY: Math.PI / 3, scale: 0.9 };
  return { rotY: lerp(from.rotY, to.rotY, u), scale: lerp(from.scale, to.scale, u) };
}

/** Person height in metres: 1.5 at 150 cm to 2.0 at 200 cm. */
export function personHeight(heightCm: number): number {
  const { min, max } = ATTRIBUTE_RANGES.heightCm;
  return mapRange(heightCm, min, max, 1.5, 2.0);
}

/** Scale needle: -110 deg at 45 kg to +110 deg at 130 kg. */
export function needleAngle(weightKg: number): number {
  const { min, max } = ATTRIBUTE_RANGES.initialWeightKg;
  const lim = (110 * Math.PI) / 180;
  return mapRange(weightKg, min, max, -lim, lim);
}

/** Weekly weight change the goal band's track spans: -0.5 to +0.5 kg/week. */
const TRACK_KG = 0.5;
/** Half the track's length in scene units (the track runs -TRACK_HALF to +TRACK_HALF). */
export const TRACK_HALF = 1.3;
/** Share of the goal view's width left free outside each track end (the scale labels line up with this). */
export const GOAL_TRACK_INSET = 0.08;
/** Scene width the goal view's camera fits, so the track spans all but GOAL_TRACK_INSET at each side. */
export const GOAL_FIT_W = (2 * TRACK_HALF) / (1 - 2 * GOAL_TRACK_INSET);

/** Track position of a weekly weight change (kg/week), clamped to the track's ends. */
export function trackX(kgPerWeek: number): number {
  return mapRange(kgPerWeek, -TRACK_KG, TRACK_KG, -TRACK_HALF, TRACK_HALF);
}

/** The goal's weekly weight band (GOAL_WEIGHT_RANGE) as [lo, hi] on the track. */
export function bandExtent(goal: GoalType): [number, number] {
  const [lo, hi] = GOAL_WEIGHT_RANGE[goal];
  return [trackX(lo), trackX(hi)];
}

/** Average weekly weight change over an episode: (final - start) / days x 7. */
export function weeklyChangeKg(startKg: number, finalKg: number, days = 60): number {
  return ((finalKg - startKg) / days) * 7;
}

const fmtKgWeek = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const MINUS = "\u2212";
const signed = (v: number) => (v < 0 ? `${MINUS}${fmtKgWeek.format(-v)}` : `+${fmtKgWeek.format(v)}`);

/** Plain-language aim for a goal, read from its weekly band. */
export function aimPhrase(goal: GoalType): string {
  const [lo, hi] = GOAL_WEIGHT_RANGE[goal];
  if (lo === -hi) return `keep weight within ±${fmtKgWeek.format(hi)} kg a week`;
  if (hi <= 0) return `lose ${fmtKgWeek.format(-hi)}–${fmtKgWeek.format(-lo)} kg a week`;
  if (lo >= 0) return `gain ${fmtKgWeek.format(lo)}–${fmtKgWeek.format(hi)} kg a week`;
  return `change ${signed(lo)} to ${signed(hi)} kg a week`;
}

/** Footprint cycle seconds: 3.6 s at 2,000 steps to 0.8 s at 14,000. */
export function stepPace(steps: number): number {
  const { min, max } = ATTRIBUTE_RANGES.activityBaselineSteps;
  return mapRange(steps, min, max, 3.6, 0.8);
}

/** Moon height: 0.1 at 5.5 h to 1.0 at 9 h. */
export function moonHeight(sleepH: number): number {
  const { min, max } = ATTRIBUTE_RANGES.sleepBaselineH;
  return mapRange(sleepH, min, max, 0.1, 1.0);
}

/** Rotation that brings cube face (seed mod 6) to the front. */
const DIE_FACES = [
  { rotX: 0, rotY: 0 },
  { rotX: 0, rotY: -Math.PI / 2 },
  { rotX: 0, rotY: Math.PI },
  { rotX: 0, rotY: Math.PI / 2 },
  { rotX: -Math.PI / 2, rotY: 0 },
  { rotX: Math.PI / 2, rotY: 0 },
] as const;

export function dieFace(seed: number): { rotX: number; rotY: number } {
  const i = (((Math.trunc(seed) % 6) + 6) % 6);
  return { ...DIE_FACES[i] };
}

/** Gauge ring fill fraction, 0 to 1. */
export function gaugeRing(adherence: number): number {
  return clip(adherence, 0, 1);
}

/** Heart scale: 0.7 at no recovery to 1.2 at full recovery. */
export function heartScale(recovery: number): number {
  return 0.7 + 0.5 * clip(recovery, 0, 1);
}
