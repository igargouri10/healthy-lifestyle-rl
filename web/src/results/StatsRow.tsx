import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { CountTo } from "../motion/CountTo";
import type { EpisodeResult } from "../rollout";
import { summarize } from "./stats";

function signedKg(v: number): string {
  return `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)} kg`;
}

interface StatProps {
  label: string;
  ppo: number;
  rule: number;
  format: (value: number) => string;
  note: string;
  isCounting: boolean;
}

function Stat({ label, ppo, rule, format, note, isCounting }: StatProps) {
  const ruleText = (value: number) => `Rule-based ${format(value)}`;
  return (
    <Card>
      <VStack gap={1}>
        <Text type="label" color="secondary">{label}</Text>
        <Text size="3xl" weight="semibold" hasTabularNumbers>{isCounting ? <CountTo value={ppo} format={format} /> : format(ppo)}</Text>
        <Text type="supporting" hasTabularNumbers>{isCounting ? <CountTo value={rule} format={ruleText} /> : ruleText(rule)}</Text>
        <Text type="supporting" color="secondary">{note}</Text>
      </VStack>
    </Card>
  );
}

export interface StatsRowProps {
  ppo: EpisodeResult;
  rule: EpisodeResult;
  /** Count the figures to their values. The page does; the video draws every frame itself and does not. */
  isCounting?: boolean;
}

const oneDecimal = (v: number) => v.toFixed(1);
const twoDecimals = (v: number) => v.toFixed(2);
const whole = (v: number) => String(Math.round(v));

export function StatsRow({ ppo, rule, isCounting = false }: StatsRowProps) {
  const p = summarize(ppo);
  const r = summarize(rule);
  return (
    <Grid columns={{ minWidth: 160, max: 4 }} gap={3}>
      <Stat label="Total reward" ppo={p.totalReward} rule={r.totalReward} format={oneDecimal} note="PPO · rule-based" isCounting={isCounting} />
      <Stat label="Safety interventions" ppo={p.interventions} rule={r.interventions} format={whole} note="days clipped of 60" isCounting={isCounting} />
      <Stat label="Weight change" ppo={p.weightChangeKg} rule={r.weightChangeKg} format={signedKg} note="over 60 days" isCounting={isCounting} />
      <Stat label="Mean adherence" ppo={p.meanAdherence} rule={r.meanAdherence} format={twoDecimals} note="0 to 1" isCounting={isCounting} />
    </Grid>
  );
}
