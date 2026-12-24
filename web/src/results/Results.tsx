/**
 * The results region: stats, charts and the day-by-day table. It renders only
 * after a run, so Dashboard loads it with React.lazy and it stays out of the
 * entry chunk.
 */
import type { EpisodeResult } from "../rollout";
import { ChartGrid } from "./ChartGrid";
import { DayTable } from "./DayTable";
import { StatsRow } from "./StatsRow";

export default function Results({ ppo, rule }: { ppo: EpisodeResult; rule: EpisodeResult }) {
  return (
    <>
      <StatsRow ppo={ppo} rule={rule} isCounting />
      <ChartGrid ppo={ppo} rule={rule} isReorderable />
      <DayTable ppo={ppo} rule={rule} />
    </>
  );
}
