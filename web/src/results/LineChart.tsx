import { VStack, HStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { useEffect, useRef, useState } from "react";
/**
 * One small-multiple line chart. Plain SVG; the crosshair index lives in the
 * parent ChartGrid so all four charts move together. Text uses text tokens,
 * series colours come from the active theme. SVG coordinates are viewBox units.
 */
import type { DayRecord, EpisodeResult } from "../rollout";

export type MetricKey = "weightKg" | "sleepH" | "steps" | "adherence";

export interface Metric {
  key: MetricKey;
  title: string;
  unit: string;
  format: (v: number) => string;
}

export const METRICS: Metric[] = [
  { key: "weightKg", title: "Weight", unit: "kg", format: (v) => `${v.toFixed(2)} kg` },
  { key: "sleepH", title: "Sleep", unit: "h", format: (v) => `${v.toFixed(2)} h` },
  { key: "steps", title: "Steps", unit: "steps", format: (v) => Math.round(v).toLocaleString("en-US") },
  { key: "adherence", title: "Adherence", unit: "0-1", format: (v) => v.toFixed(3) },
];

export interface ChartColors {
  ppo: string;
  rule: string;
  rug: string;
  text: string;
  grid: string;
  surface: string;
  font: string;
}

const FALLBACK_W = 520;
const H = 220;
const PAD = { l: 52, r: 16, t: 12, b: 26 };
const FONT = 11;

export function niceTicks(lo: number, hi: number, count = 4): number[] {
  const span = hi - lo || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) ?? raw;
  const start = Math.ceil(lo / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= hi + 1e-9; v += step) ticks.push(+v.toPrecision(12));
  return ticks;
}

export interface LineChartProps {
  metric: Metric;
  ppo: EpisodeResult;
  rule: EpisodeResult;
  colors: ChartColors;
  /** Shared crosshair day index (0-based), or null. */
  index: number | null;
  /** True when the pointer or keyboard focus is on this chart (it shows the tooltip). */
  isActive: boolean;
  onIndex: (i: number | null, fromChart: MetricKey) => void;
  /** Step the crosshair by delta days; the grid knows the current index. */
  onStep: (delta: number, fromChart: MetricKey) => void;
}

export function LineChart({ metric, ppo, rule, colors, index, isActive, onIndex, onStep }: LineChartProps) {
  const n = ppo.days.length;
  // The viewBox width is the measured container width, so SVG text renders at its CSS size.
  const wrapRef = useRef<HTMLElement>(null);
  const [W, setW] = useState(FALLBACK_W);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const w = Math.round(entries[0]?.contentRect.width ?? 0);
      if (w > 0) setW(w);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const values = [...ppo.days, ...rule.days].map((d) => d[metric.key]);
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (metric.key === "adherence") hi = Math.max(hi, 1);
  const padY = (hi - lo) * 0.08 || 1;
  lo -= padY;
  hi += padY;
  const x = (i: number) => PAD.l + (i / Math.max(n - 1, 1)) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const path = (days: DayRecord[]) =>
    days.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d[metric.key]).toFixed(1)}`).join("");

  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width) return 0;
    const px = ((e.clientX - r.left) / r.width) * W;
    return Math.max(0, Math.min(n - 1, Math.round(((px - PAD.l) / (W - PAD.l - PAD.r)) * (n - 1))));
  };

  const text = { fill: colors.text, fontSize: FONT, fontFamily: colors.font };
  const tickX = [1, 15, 30, 45, 60].filter((d) => d <= n);

  const tipRows =
    index === null
      ? []
      : [
          { id: "ppo", label: "PPO", color: colors.ppo, d: ppo.days[index] },
          { id: "rule", label: "Rule-based", color: colors.rule, d: rule.days[index] },
        ];
  const flip = index !== null && x(index) > W / 2;
  const tipSpace = index === null ? 0 : flip ? x(index) - 12 : W - x(index) - 12;

  return (
    <VStack ref={wrapRef} style={{ position: "relative" }}>
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`${metric.title} over ${n} days, PPO versus rule-based baseline. Focus and use the left and right arrow keys to inspect days.`}
      tabIndex={0}
      width="100%"
      onPointerMove={(e) => onIndex(pick(e), metric.key)}
      onPointerLeave={() => onIndex(null, metric.key)}
      onBlur={() => onIndex(null, metric.key)}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        onStep(e.key === "ArrowRight" ? 1 : -1, metric.key);
      }}
    >
      {niceTicks(lo, hi).map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke={colors.grid} strokeWidth={1} />
          <text x={PAD.l - 8} y={y(t) + 4} textAnchor="end" {...text}>
            {metric.key === "steps" ? `${Math.round(t / 1000)}k` : String(+t.toFixed(2))}
          </text>
        </g>
      ))}
      {tickX.map((d) => (
        <text key={d} x={x(d - 1)} y={H - 6} textAnchor="middle" {...text}>{`d${d}`}</text>
      ))}
      <line x1={PAD.l} x2={W - PAD.r} y1={H - PAD.b} y2={H - PAD.b} stroke={colors.grid} strokeWidth={1.5} />
      {/* Rule-based first so PPO draws on top. */}
      <path d={path(rule.days)} fill="none" stroke={colors.rule} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      <path d={path(ppo.days)} fill="none" stroke={colors.ppo} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
      {ppo.days.map((d, i) =>
        d.intervention ? (
          <rect key={d.day} data-rug="" x={x(i) - 1.5} y={H - PAD.b - 7} width={3} height={7} rx={1} fill={colors.rug} />
        ) : null,
      )}
      <line
        data-crosshair=""
        x1={index === null ? 0 : x(index)}
        x2={index === null ? 0 : x(index)}
        y1={PAD.t}
        y2={H - PAD.b}
        stroke={colors.text}
        strokeWidth={1}
        strokeDasharray="3 3"
        visibility={index === null ? "hidden" : "visible"}
      />
      {index !== null
        ? tipRows.map((r) => (
            <circle key={r.id} cx={x(index)} cy={y(r.d[metric.key])} r={4.5} fill={r.color} stroke={colors.surface} strokeWidth={1.5} />
          ))
        : null}
    </svg>
    {index !== null && isActive ? (
      <VStack
        data-tooltip=""
        gap={1}
        style={{
          position: "absolute",
          top: PAD.t,
          left: flip ? x(index) - 12 : x(index) + 12,
          transform: flip ? "translateX(-100%)" : undefined,
          maxWidth: Math.max(140, tipSpace),
          pointerEvents: "none",
          padding: "var(--spacing-2)",
          background: "var(--color-background-surface)",
          border: "1px solid var(--color-border-emphasized)",
          borderRadius: "var(--radius-md)",
        }}
      >
        <Text type="label" weight="semibold">{`Day ${index + 1} · ${metric.title}`}</Text>
        {tipRows.map((r) => (
          <HStack key={r.id} gap={2} align="start">
            <svg width={16} height={14} viewBox="0 0 16 14" aria-hidden="true" style={{ flexShrink: 0 }}>
              <line x1={1} x2={15} y1={7} y2={7} stroke={r.color} strokeWidth={2} strokeLinecap="round" />
            </svg>
            <Text type="supporting">
              <Text type="supporting" weight="semibold">{metric.format(r.d[metric.key])}</Text>
              {` ${r.label}: ${r.d.actionMeaning}${r.d.intervention ? " (safety clipped)" : ""}`}
            </Text>
          </HStack>
        ))}
      </VStack>
    ) : null}
    </VStack>
  );
}
