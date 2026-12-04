import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { useTheme } from "@astryxdesign/core/theme";
import { useMemo, useState } from "react";
import { HONEST_LINE } from "../copy";
import type { EpisodeResult } from "../rollout";
import { type ChartColors, LineChart, METRICS, type MetricKey } from "./LineChart";

function Swatch({ kind, color }: { kind: "line" | "rug"; color: string }) {
  return (
    <svg width={24} height={14} viewBox="0 0 24 14" aria-hidden="true">
      {kind === "line" ? (
        <line x1={1} x2={23} y1={7} y2={7} stroke={color} strokeWidth={2} strokeLinecap="round" />
      ) : (
        <rect x={10.5} y={2} width={3} height={10} rx={1} fill={color} />
      )}
    </svg>
  );
}

export interface ChartGridProps {
  ppo: EpisodeResult;
  rule: EpisodeResult;
  /** The honest result line under the legend. The video shows it in its own card and turns this off. */
  hasHonestLine?: boolean;
}

export function ChartGrid({ ppo, rule, hasHonestLine = true }: ChartGridProps) {
  const { tokens } = useTheme();
  const colors: ChartColors = useMemo(
    () => ({
      ppo: tokens["--color-data-categorical-blue"],
      rule: tokens["--color-data-categorical-orange"],
      rug: tokens["--color-data-categorical-red"],
      text: tokens["--color-text-secondary"],
      grid: tokens["--color-border-emphasized"],
      surface: tokens["--color-background-surface"],
      font: tokens["--font-family-body"],
    }),
    [tokens],
  );

  const n = ppo.days.length;
  const [hover, setHover] = useState<{ index: number; chart: MetricKey } | null>(null);

  const setIndex = (i: number | null, chart: MetricKey) => setHover(i === null ? null : { index: i, chart });
  const step = (delta: number, chart: MetricKey) =>
    setHover((h) => {
      const from = h ? h.index : n - 1;
      return { index: Math.max(0, Math.min(n - 1, from + delta)), chart };
    });

  return (
    <VStack gap={4}>
      <VStack gap={2}>
        <HStack gap={4} align="center" wrap="wrap">
          <HStack gap={1} align="center">
            <Swatch kind="line" color={colors.ppo} />
            <Text type="supporting">PPO</Text>
          </HStack>
          <HStack gap={1} align="center">
            <Swatch kind="line" color={colors.rule} />
            <Text type="supporting">Rule-based</Text>
          </HStack>
          <HStack gap={1} align="center">
            <Swatch kind="rug" color={colors.rug} />
            <Text type="supporting">Safety layer clipped PPO's action</Text>
          </HStack>
        </HStack>
        <Text type="supporting" color="secondary">Where only blue shows, both policies produced the same value.</Text>
        {hasHonestLine ? <Text type="supporting" color="secondary">{HONEST_LINE}</Text> : null}
      </VStack>
      <Grid columns={{ minWidth: 300, max: 2 }} gap={4}>
        {METRICS.map((m) => (
          <Card key={m.key}>
            <VStack gap={2}>
              <HStack gap={2} align="end">
                <Text type="label" weight="semibold">{m.title}</Text>
                <Text type="supporting" color="secondary">{m.unit}</Text>
              </HStack>
              <LineChart
                metric={m}
                ppo={ppo}
                rule={rule}
                colors={colors}
                index={hover ? hover.index : null}
                isActive={hover?.chart === m.key}
                onIndex={setIndex}
                onStep={step}
              />
            </VStack>
          </Card>
        ))}
      </Grid>
    </VStack>
  );
}
