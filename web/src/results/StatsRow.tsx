import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import type { EpisodeResult } from "../rollout";
import { summarize } from "./stats";

function signedKg(v: number): string {
  return `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)} kg`;
}

function Stat({ label, ppo, rule, note }: { label: string; ppo: string; rule: string; note: string }) {
  return (
    <Card>
      <VStack gap={1}>
        <Text type="label" color="secondary">{label}</Text>
        <Text size="3xl" weight="semibold" hasTabularNumbers>{ppo}</Text>
        <Text type="supporting" hasTabularNumbers>{`Rule-based ${rule}`}</Text>
        <Text type="supporting" color="secondary">{note}</Text>
      </VStack>
    </Card>
  );
}

export function StatsRow({ ppo, rule }: { ppo: EpisodeResult; rule: EpisodeResult }) {
  const p = summarize(ppo);
  const r = summarize(rule);
  return (
    <Grid columns={{ minWidth: 160, max: 4 }} gap={3}>
      <Stat label="Total reward" ppo={p.totalReward.toFixed(1)} rule={r.totalReward.toFixed(1)} note="PPO · rule-based" />
      <Stat label="Safety interventions" ppo={String(p.interventions)} rule={String(r.interventions)} note="days clipped of 60" />
      <Stat label="Weight change" ppo={signedKg(p.weightChangeKg)} rule={signedKg(r.weightChangeKg)} note="over 60 days" />
      <Stat label="Mean adherence" ppo={p.meanAdherence.toFixed(2)} rule={r.meanAdherence.toFixed(2)} note="0 to 1" />
    </Grid>
  );
}
