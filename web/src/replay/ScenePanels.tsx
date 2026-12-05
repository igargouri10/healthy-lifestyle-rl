/**
 * Parts of the replay frame that the page also shows outside the player: the
 * day caption and the "Today's state" gauges. ReplayScene draws them inside
 * the frame (layout "full"); under a stage-only player on phones the page
 * draws them below it, for the current day. No three.js here.
 */
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill } from "remotion";
import type { DayRecord } from "../rollout";
import { useObjectColors } from "../three/colors";
import { gaugeRing, heartScale, moonHeight, needleAngle } from "../three/poses";
import { captionFor } from "./captions";

/** Clears the inset and 100% size AbsoluteFill applies, so a box sizes from its own style. */
export const RESET: CSSProperties = { top: "auto", left: "auto", right: "auto", bottom: "auto", width: "auto", height: "auto" };

/** Box in normal flow (a flex column unless the style says otherwise). */
export function Flow({ style, children }: { style?: CSSProperties; children?: ReactNode }) {
  return <AbsoluteFill style={{ ...RESET, position: "relative", ...style }}>{children}</AbsoluteFill>;
}

export interface GaugeValues {
  adherence: number;
  recovery: number;
  weightKg: number;
  sleepH: number;
}

/** A day's own gauge values (the page shows these under a stage-only player). */
export function gaugeValuesOf(day: DayRecord): GaugeValues {
  return { adherence: day.adherence, recovery: day.recovery, weightKg: day.weightKg, sleepH: day.sleepH };
}

/**
 * The day's caption, with the part before the colon in bold (error colour on a
 * safety-clip day). Sized by its container's font, so the frame and the page
 * both use it.
 */
export function CaptionText({ day }: { day: DayRecord }) {
  const text = captionFor(day);
  const cut = text.indexOf(":");
  const lead = cut > 0 ? text.slice(0, cut + 1) : "";
  const rest = cut > 0 ? text.slice(cut + 1) : text;
  return (
    <>
      {lead ? (
        <b style={{ color: day.intervention ? "var(--color-text-error)" : "var(--color-text-accent)" }}>{lead}</b>
      ) : null}
      {rest}
    </>
  );
}

const fmt2 = (v: number) => v.toFixed(2);

/** Sizes for GaugeGrid: numbers are composition units in the frame; the page passes token strings. */
export interface GaugeSizing {
  columns: number;
  art: number | string;
  label: number | string;
  value: number | string;
  gap: number | string;
  cellPadding: number | string;
  border: string;
  radius: number | string;
}

/** The four "Today's state" gauges: adherence ring, recovery heart, weight needle, sleep moon. */
export function GaugeGrid({ values: gauge, sizing }: { values: GaugeValues; sizing: GaugeSizing }) {
  const colors = useObjectColors();
  const ring = gaugeRing(gauge.adherence);
  const circ = 2 * Math.PI * 38;
  const needleDeg = (needleAngle(gauge.weightKg) * 180) / Math.PI;
  const moonY = 78 - 56 * moonHeight(gauge.sleepH);

  const cell = (label: string, value: string, svg: ReactNode) => (
    <Flow
      style={{
        minWidth: 0,
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        padding: sizing.cellPadding,
        border: sizing.border,
        borderRadius: sizing.radius,
      }}
    >
      <svg viewBox="0 0 100 100" style={{ width: sizing.art, height: sizing.art }} aria-hidden>
        {svg}
      </svg>
      <Flow style={{ fontSize: sizing.label, lineHeight: 1.2, color: "var(--color-text-secondary)" }}>{label}</Flow>
      <Flow style={{ fontSize: sizing.value, lineHeight: 1.2, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>{value}</Flow>
    </Flow>
  );

  return (
    <Flow
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${sizing.columns}, minmax(0, 1fr))`,
        gridAutoRows: "1fr",
        gap: sizing.gap,
        flex: 1,
        minHeight: 0,
      }}
    >
      {cell(
        "Adherence",
        fmt2(gauge.adherence),
        <>
          <circle cx="50" cy="50" r="38" fill="none" stroke={colors.muted} strokeWidth="14" />
          <circle
            cx="50"
            cy="50"
            r="38"
            fill="none"
            stroke={colors.green}
            strokeWidth="14"
            strokeDasharray={`${ring * circ} ${circ}`}
            transform="rotate(-90 50 50)"
          />
          <path d="M37 51l9 9 17-19" fill="none" stroke={colors.green} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
        </>,
      )}
      {cell(
        "Recovery",
        fmt2(gauge.recovery),
        <g transform={`translate(50 52) scale(${heartScale(gauge.recovery) / 1.2}) translate(-50 -52)`}>
          <path
            d="M50 88 C20 66 6 50 6 32 C6 18 17 8 30 8 C39 8 46 13 50 21 C54 13 61 8 70 8 C83 8 94 18 94 32 C94 50 80 66 50 88Z"
            fill={colors.red}
          />
        </g>,
      )}
      {cell(
        "Weight",
        `${fmt2(gauge.weightKg)} kg`,
        <>
          <rect x="6" y="24" width="88" height="66" rx="14" fill={colors.surface} stroke={colors.line} strokeWidth="3" />
          <path d="M22 70 A28 28 0 0 1 78 70" fill="none" stroke={colors.line} strokeWidth="4" />
          <line
            x1="50"
            y1="70"
            x2="50"
            y2="40"
            stroke={colors.orange}
            strokeWidth="5"
            strokeLinecap="round"
            transform={`rotate(${needleDeg} 50 70)`}
          />
          <circle cx="50" cy="70" r="5" fill={colors.ink} />
        </>,
      )}
      {cell(
        "Sleep",
        `${gauge.sleepH.toFixed(1)} h`,
        <>
          <rect x="4" y="4" width="92" height="92" rx="16" fill={colors.nightTop} />
          <circle cx="50" cy={moonY} r="15" fill={colors.moon} />
          <path d="M4 82 Q50 62 96 82 L96 84 Q96 96 84 96 L16 96 Q4 96 4 84Z" fill={colors.dark} />
        </>,
      )}
    </Flow>
  );
}
