/**
 * 60 day cells under the replay: a changed target, a held day, and a clip
 * marker under days the safety layer clipped. Played days show in full
 * colour, days still to come are faded. The whole strip is one slider for
 * keyboards and screen readers (Left/Right, Home/End); a click on a cell
 * seeks to that day.
 */
import { Grid } from "@astryxdesign/core/Grid";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import type { KeyboardEvent } from "react";
import type { DayRecord } from "../rollout";
import { captionFor } from "./captions";

export type CellState = "changed" | "held" | "clipped";

export function cellState(d: DayRecord): CellState {
  if (d.intervention) return "clipped";
  return d.action === 0 ? "held" : "changed";
}

const FILL: Record<CellState, string> = {
  changed: "var(--color-data-categorical-blue)",
  held: "var(--color-data-blue-2)",
  clipped: "var(--color-data-categorical-blue)",
};

const CELL_HEIGHT = "var(--spacing-6)";
const MARK_HEIGHT = "var(--spacing-1)";

export interface ScrubberProps {
  days: DayRecord[];
  /** 0-based current day. */
  current: number;
  onSeek: (day: number) => void;
}

export function Scrubber({ days, current, onSeek }: ScrubberProps) {
  const last = days.length - 1;
  const onKeyDown = (e: KeyboardEvent) => {
    const next =
      e.key === "ArrowRight" || e.key === "ArrowUp"
        ? current + 1
        : e.key === "ArrowLeft" || e.key === "ArrowDown"
          ? current - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? last
              : null;
    if (next === null) return;
    e.preventDefault();
    onSeek(Math.min(last, Math.max(0, next)));
  };
  const day = days[current];

  return (
    <VStack
      gap={1}
      width="100%"
      role="slider"
      tabIndex={0}
      aria-label="Replay day"
      aria-valuemin={1}
      aria-valuemax={days.length}
      aria-valuenow={current + 1}
      aria-valuetext={day ? `Day ${current + 1} of ${days.length}. ${captionFor(day)}` : undefined}
      onKeyDown={onKeyDown}
      style={{ cursor: "pointer", borderRadius: "var(--radius-element)" }}
    >
      <Grid columns={days.length} gap={0.5}>
        {days.map((d, i) => {
          const state = cellState(d);
          return (
            <VStack
              key={d.day}
              gap={0.5}
              data-state={state}
              data-current={i === current ? "true" : undefined}
              aria-hidden
              onClick={() => onSeek(i)}
            >
              <VStack
                height={CELL_HEIGHT}
                style={{
                  background: FILL[state],
                  opacity: i <= current ? 1 : 0.3,
                  borderRadius: "var(--radius-inner)",
                  outline: i === current ? "var(--border-width) solid var(--color-text-primary)" : undefined,
                  outlineOffset: "var(--border-width)",
                }}
              />
              <VStack
                height={MARK_HEIGHT}
                style={{
                  background: state === "clipped" ? "var(--color-data-categorical-red)" : "transparent",
                  borderRadius: "var(--radius-full)",
                }}
              />
            </VStack>
          );
        })}
      </Grid>
    </VStack>
  );
}

/** Small key for the three cell states. */
export function ScrubberLegend() {
  const swatch = (fill: string) => (
    <VStack width="var(--spacing-3)" height="var(--spacing-3)" style={{ background: fill, borderRadius: "var(--radius-inner)" }} />
  );
  const item = (fill: string, label: string) => (
    <HStack gap={1} align="center">
      {swatch(fill)}
      <Text type="supporting" color="secondary">
        {label}
      </Text>
    </HStack>
  );
  return (
    <HStack gap={3} wrap="wrap">
      {item(FILL.changed, "Changed a target")}
      {item(FILL.held, "Held steady")}
      {item("var(--color-data-categorical-red)", "Clipped by the safety layer")}
    </HStack>
  );
}
