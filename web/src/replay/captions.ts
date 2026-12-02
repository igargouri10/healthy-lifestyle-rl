import type { DayRecord } from "../rollout";

const CLIP_SENTENCES: Record<string, string> = {
  calorie_delta: "Safety layer clipped it: the calorie target would have changed too much in one day.",
  calorie_floor: "Safety layer clipped it: this would push the calorie target below the safe floor.",
  calorie_ceiling: "Safety layer clipped it: this would push the calorie target above the safe ceiling.",
  sleep_floor: "Safety layer clipped it: this would cut the sleep goal below the safe minimum.",
  sleep_ceiling: "Safety layer clipped it: this would push the sleep goal above the safe maximum.",
  step_increase: "Safety layer clipped it: the step goal would have jumped too far in one day.",
  step_floor: "Safety layer clipped it: this would drop the step goal below the safe minimum.",
  protein_floor: "Safety layer clipped it: this would push protein below the safe minimum.",
  protein_ceiling: "Safety layer clipped it: this would push protein above the safe maximum.",
  low_recovery_block: "Safety layer clipped it: recovery is too low to add more steps today.",
};

const GENERIC_CLIP = "Safety layer clipped it: the change went outside a safe range.";

export function captionFor(day: DayRecord): string {
  if (day.intervention) {
    const id = day.clipped[0];
    return (id !== undefined && CLIP_SENTENCES[id]) || GENERIC_CLIP;
  }
  if (day.action === 0) return "Holds steady: no target changes today.";
  return `Chose: ${day.actionMeaning}.`;
}
