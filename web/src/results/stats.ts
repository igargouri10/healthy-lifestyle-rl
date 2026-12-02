import type { EpisodeResult } from "../rollout";

export interface Summary {
  totalReward: number;
  interventions: number;
  weightChangeKg: number;
  meanAdherence: number;
}

export function summarize(r: EpisodeResult): Summary {
  const last = r.days[r.days.length - 1];
  return {
    totalReward: r.totalReward,
    interventions: r.interventions,
    weightChangeKg: last.weightKg - r.startWeightKg,
    meanAdherence: r.days.reduce((a, d) => a + d.adherence, 0) / r.days.length,
  };
}
