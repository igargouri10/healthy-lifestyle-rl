import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { useTheme } from "@astryxdesign/core/theme";
import { useToast } from "@astryxdesign/core/Toast";
import { VisuallyHidden } from "@astryxdesign/core/VisuallyHidden";
import { GripVertical } from "lucide-react";
import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import { HONEST_LINE } from "../copy";
import { FlipRegion } from "../motion/FlipRegion";
import { moveItem, recordMove, type Move } from "../motion/math";
import { useSortable } from "../motion/useSortable";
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
  /** Lets the viewer move the charts, e.g. to put two of them side by side. Off in the video. */
  isReorderable?: boolean;
}

const METRIC_BY_KEY = new Map<string, (typeof METRICS)[number]>(METRICS.map((m) => [m.key, m]));

const chartCards = (grid: HTMLElement): [string, HTMLElement][] =>
  [...grid.querySelectorAll<HTMLElement>("[data-chart]")].map((card) => [card.dataset.chart!, card]);

/** The order of the charts, with undo. Like the rest of the page's state it lasts for the visit. */
function useChartOrder() {
  const [order, setOrder] = useState<string[]>(() => METRICS.map((m) => m.key));
  const [drops, setDrops] = useState(0);
  const [spoken, setSpoken] = useState("");
  const history = useRef<Move<string>[]>([]);
  const current = useRef(order);
  const showToast = useToast();
  const title = (id: string) => METRIC_BY_KEY.get(id)?.title ?? id;

  const show = (next: string[], text: string) => {
    current.current = next;
    setOrder(next);
    setSpoken(text);
  };
  const move = (id: string, to: number, via: Move<string>["via"]) => {
    const before = current.current;
    const from = before.indexOf(id);
    if (from === to || !(to in before)) return;
    history.current = recordMove(history.current, { id, via, before });
    show(moveItem(before, from, to), `${title(id)} chart, position ${to + 1} of ${before.length}`);
    const dismiss = showToast({
      uniqueID: "chart-moved",
      body: `${title(id)} chart moved to position ${to + 1}.`,
      autoHideDuration: 10_000,
      endContent: (
        <Button
          label="Undo"
          variant="ghost"
          size="sm"
          onClick={() => {
            dismiss();
            const last = history.current.pop();
            if (last) show(last.before, `${title(last.id)} chart back at position ${last.before.indexOf(last.id) + 1}`);
          }}
        />
      ),
    });
  };
  const drop = (id: string, to: number) => {
    // Also settles a drag that ends where it began.
    setDrops((n) => n + 1);
    move(id, to, "drag");
  };
  return { order, spoken, move, drop, watch: `${order.join()} ${drops}` };
}

export function ChartGrid({ ppo, rule, hasHonestLine = true, isReorderable = false }: ChartGridProps) {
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

  const gridRef = useRef<HTMLDivElement>(null);
  const { order, spoken, move, drop, watch } = useChartOrder();
  const { dragged, start } = useSortable(drop);
  const onGripKey = (e: KeyboardEvent, id: string) => {
    const at = order.indexOf(id);
    const to = { ArrowLeft: at - 1, ArrowUp: at - 1, ArrowRight: at + 1, ArrowDown: at + 1, Home: 0, End: order.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    move(id, to, "key");
  };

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
      <FlipRegion container={gridRef} items={chartCards} watch={watch}>
        <Grid ref={gridRef} columns={{ minWidth: 300, max: 2 }} gap={4} data-sorting={dragged ? "" : undefined}>
          {order.map((id) => METRIC_BY_KEY.get(id)!).map((m, position) => (
            <Card key={m.key} data-chart={m.key} data-dragging={dragged === m.key ? "" : undefined}>
              <VStack gap={2}>
                <HStack gap={2} align="center" justify="between">
                  <HStack gap={2} align="end">
                    <Text type="label" weight="semibold">{m.title}</Text>
                    <Text type="supporting" color="secondary">{m.unit}</Text>
                  </HStack>
                  {isReorderable ? (
                    <Button
                      label={`Move the ${m.title} chart. Position ${position + 1} of ${order.length}. Drag, or use the arrow keys`}
                      icon={<GripVertical />}
                      variant="ghost"
                      size="sm"
                      data-grip
                      onPointerDown={(e) => {
                        if (gridRef.current) start(e, m.key, chartCards(gridRef.current));
                      }}
                      onKeyDown={(e) => onGripKey(e, m.key)}
                    >
                      <Text type="supporting" data-grip-label>Drag to move</Text>
                    </Button>
                  ) : null}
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
      </FlipRegion>
      {isReorderable ? <VisuallyHidden aria-live="polite">{spoken}</VisuallyHidden> : null}
    </VStack>
  );
}
