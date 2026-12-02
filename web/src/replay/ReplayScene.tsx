/**
 * The 60-day replay as a Remotion composition: the stage (agent, safety
 * shield, person and a flying action token), the caption, and the "Today's
 * state" gauges for one policy. Everything is driven by useCurrentFrame(), so
 * the page player and the rendered video (Task 8) show the same frames.
 *
 * This is a video frame, not page layout: sizes are composition units of the
 * 1280 x 720 canvas (the player scales the whole frame), and colours come from
 * the Astryx theme tokens. On phones (viewport <= 860 wide, as in the mockup)
 * the gauges stack under the stage instead of sitting beside it.
 */
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { ThreeCanvas } from "@remotion/three";
import { ClipboardList, Cpu, ShieldAlert, User, type LucideIcon } from "lucide-react";
import { useMemo, type CSSProperties, type ReactNode } from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import type { DayRecord, EpisodeResult } from "../rollout";
import { AgentChip } from "../three/objects/AgentChip";
import { Clipboard } from "../three/objects/Clipboard";
import { Person } from "../three/objects/Person";
import { Shield } from "../three/objects/Shield";
import { useObjectColors } from "../three/colors";
import { gaugeRing, heartScale, moonHeight, needleAngle } from "../three/poses";
import { hasWebGL } from "../three/webgl";
import { captionFor } from "./captions";
import type { Policy } from "./state";
import { buildTimeline, frameToDay, PAGE_TIMING, type TimelineOptions } from "./timeline";

export const COMPOSITION_WIDTH = 1280;
export const COMPOSITION_HEIGHT = 720;

// A type alias, not an interface: Remotion's Player needs props that fit Record<string, unknown>.
export type ReplaySceneProps = {
  episodes: { ppo: EpisodeResult; rule: EpisodeResult };
  policy: Policy;
  timing?: TimelineOptions;
};

export const POLICY_LABEL: Record<Policy, string> = { ppo: "PPO agent", rule: "Rule-based" };

/** Short token labels, one per action index (mockup wording). */
const TOKEN_LABEL = [
  "maintain",
  "− calories",
  "+ calories",
  "+ steps",
  "− steps / recover",
  "+ sleep",
  "+ protein",
  "rebalance carbs",
];

/** Where the agent, shield and person stand, as fractions of the stage width. */
const AGENT_X = 0.18;
const SHIELD_X = 0.55;
const PERSON_X = 0.82;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

/** Everything one frame needs, derived from the frame number alone. */
interface FrameState {
  dayIndex: number;
  day: DayRecord;
  /** Values eased from the previous day over the day's first frames. */
  gauge: { adherence: number; recovery: number; weightKg: number; sleepH: number };
  /** 0 to 1 through this day's span (including a clip hold). */
  progress: number;
  /** 0 to 1 through the day's base frames (without the hold). */
  beat: number;
  /** Shield raise, 0 to 1. */
  shieldUp: number;
}

function useFrameState(days: DayRecord[], timing: TimelineOptions): FrameState {
  const frame = useCurrentFrame();
  const timeline = useMemo(() => buildTimeline(days, timing), [days, timing]);
  const dayIndex = frameToDay(timeline, frame);
  const day = days[dayIndex];
  const prev = days[Math.max(0, dayIndex - 1)];
  const local = frame - timeline.startFrame[dayIndex];
  const span = timing.framesPerDay + (day.intervention ? timing.clipHoldFrames : 0);
  const beat = clamp01(local / timing.framesPerDay);
  const t = dayIndex === 0 ? 1 : beat;
  const shieldUp = day.intervention
    ? interpolate(local, [0, 6, span - 4, span], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })
    : 0;
  return {
    dayIndex,
    day,
    gauge: {
      adherence: lerp(prev.adherence, day.adherence, t),
      recovery: lerp(prev.recovery, day.recovery, t),
      weightKg: lerp(prev.weightKg, day.weightKg, t),
      sleepH: lerp(prev.sleepH, day.sleepH, t),
    },
    progress: clamp01(local / span),
    beat,
    shieldUp,
  };
}

/** Token position (stage-width fraction), lift and opacity for this frame. */
function tokenPose(day: DayRecord, p: number): { x: number; drop: number; tilt: number; opacity: number } | null {
  if (day.action === 0 && !day.intervention) return null;
  if (!day.intervention) {
    const opacity = p < 0.15 ? p / 0.15 : p > 0.85 ? (1 - p) / 0.15 : 1;
    return { x: lerp(AGENT_X + 0.08, PERSON_X - 0.08, easeInOut(p)), drop: 0, tilt: 0, opacity };
  }
  // Blocked: fly to the shield, bounce back, then fall away.
  if (p < 0.3) {
    const u = p / 0.3;
    return { x: lerp(AGENT_X + 0.08, SHIELD_X - 0.06, easeInOut(u)), drop: 0, tilt: 0, opacity: clamp01(u / 0.3) };
  }
  if (p < 0.42) {
    const u = (p - 0.3) / 0.12;
    return { x: lerp(SHIELD_X - 0.06, SHIELD_X - 0.1, u), drop: -0.04 * Math.sin(Math.PI * u), tilt: -12 * u, opacity: 1 };
  }
  const u = (p - 0.42) / 0.58;
  return { x: SHIELD_X - 0.1 - 0.03 * u, drop: 0.35 * u * u, tilt: -12 - 18 * u, opacity: clamp01(1 - u * 1.4) };
}

const RESET: CSSProperties = { top: "auto", left: "auto", right: "auto", bottom: "auto", width: "auto", height: "auto" };

/** Absolutely placed box inside the frame, in composition units. */
function Place({ style, children }: { style: CSSProperties; children?: ReactNode }) {
  return <AbsoluteFill style={{ ...RESET, ...style }}>{children}</AbsoluteFill>;
}

/** Box in normal flow (a flex column unless the style says otherwise). */
function Flow({ style, children }: { style?: CSSProperties; children?: ReactNode }) {
  return <AbsoluteFill style={{ ...RESET, position: "relative", ...style }}>{children}</AbsoluteFill>;
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface SceneLayout {
  stageCard: Box;
  gaugeCard: Box;
  header: number;
  /** Height of the caption band under the 3D stage. */
  captionBand: number;
  gaugePad: number;
  hasGaugeTitle: boolean;
  gaugeColumns: 2 | 4;
  gaugeArt: number;
  font: { header: number; day: number; caption: number; token: number; gaugeLabel: number; gaugeValue: number };
}

const PAD = 32;
const GAP = 24;
const INNER_H = COMPOSITION_HEIGHT - 2 * PAD;
const INNER_W = COMPOSITION_WIDTH - 2 * PAD;

const SIDE_STAGE_W = 780;
const SIDE_BY_SIDE: SceneLayout = {
  stageCard: { left: PAD, top: PAD, width: SIDE_STAGE_W, height: INNER_H },
  gaugeCard: { left: PAD + SIDE_STAGE_W + GAP, top: PAD, width: INNER_W - SIDE_STAGE_W - GAP, height: INNER_H },
  header: 72,
  captionBand: 120,
  gaugePad: 24,
  hasGaugeTitle: true,
  gaugeColumns: 2,
  gaugeArt: 110,
  font: { header: 26, day: 40, caption: 26, token: 22, gaugeLabel: 22, gaugeValue: 32 },
};

// Phones scale the frame to about a quarter, so type is much larger here and
// the gauges sit in one row under the stage.
const STACKED_GAUGE_H = 216;
const STACKED: SceneLayout = {
  stageCard: { left: PAD, top: PAD, width: INNER_W, height: INNER_H - STACKED_GAUGE_H - GAP },
  gaugeCard: { left: PAD, top: PAD + INNER_H - STACKED_GAUGE_H, width: INNER_W, height: STACKED_GAUGE_H },
  header: 70,
  captionBand: 150,
  gaugePad: 16,
  hasGaugeTitle: false,
  gaugeColumns: 4,
  gaugeArt: 64,
  font: { header: 40, day: 50, caption: 38, token: 34, gaugeLabel: 40, gaugeValue: 48 },
};

const CARD: CSSProperties = {
  background: "var(--color-background-surface)",
  border: "2px solid var(--color-border)",
  borderRadius: 24,
  overflow: "hidden",
};

export function ReplayScene({ episodes, policy, timing = PAGE_TIMING }: ReplaySceneProps) {
  const days = episodes[policy].days;
  const f = useFrameState(days, timing);
  const isStacked = useMediaQuery("(max-width: 860px)");
  const layout = isStacked ? STACKED : SIDE_BY_SIDE;
  const { stageCard, gaugeCard, font } = layout;
  const stage: Box = {
    left: 0,
    top: layout.header,
    width: stageCard.width,
    height: stageCard.height - layout.header - layout.captionBand,
  };
  const AgentIcon = policy === "ppo" ? Cpu : ClipboardList;

  return (
    <AbsoluteFill style={{ background: "var(--color-background-body)", fontFamily: "var(--font-family-body)", color: "var(--color-text-primary)" }}>
      <Place style={{ ...stageCard, ...CARD }}>
        <Place style={{ left: 28, top: 0, width: stageCard.width - 56, height: layout.header, flexDirection: "row", alignItems: "center", gap: 14 }}>
          <AgentIcon size={font.header * 1.2} color="var(--color-icon-secondary)" aria-hidden />
          <Flow style={{ fontSize: font.header, fontWeight: 700, color: "var(--color-text-secondary)" }}>{POLICY_LABEL[policy]}</Flow>
          <Flow style={{ marginLeft: "auto", fontSize: font.day, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
            {`Day ${f.dayIndex + 1} / ${days.length}`}
          </Flow>
        </Place>
        <Place style={{ ...stage, background: "var(--color-background-muted)" }}>
          {hasWebGL() ? <Stage3D policy={policy} f={f} box={stage} /> : <Stage2D policy={policy} f={f} box={stage} />}
          <Token f={f} box={stage} size={font.token} />
        </Place>
        <Caption day={f.day} size={font.caption} box={{ left: 0, top: stage.top + stage.height, width: stageCard.width, height: layout.captionBand }} />
      </Place>
      <Place style={{ ...gaugeCard, ...CARD, padding: layout.gaugePad, gap: 16 }}>
        {layout.hasGaugeTitle ? (
          <Flow style={{ fontSize: font.header, fontWeight: 700, color: "var(--color-text-secondary)" }}>Today's state</Flow>
        ) : null}
        <Gauges f={f} layout={layout} />
      </Place>
    </AbsoluteFill>
  );
}

/** Perspective camera settings shared by the stage objects and the token overlay. */
const CAMERA_Z = 9;
const FOV = 35;

function worldX(frac: number, box: Box): number {
  const visibleH = 2 * CAMERA_Z * Math.tan((FOV * Math.PI) / 360);
  return (frac - 0.5) * visibleH * (box.width / box.height);
}

function Stage3D({ policy, f, box }: { policy: Policy; f: FrameState; box: Box }) {
  const colors = useObjectColors();
  const pulse = clamp01(1 - f.beat);
  return (
    <ThreeCanvas
      width={box.width}
      height={box.height}
      camera={{ position: [0, 0.6, CAMERA_Z], fov: FOV }}
      gl={{ alpha: true, antialias: true }}
      style={{ position: "absolute", inset: 0 }}
    >
      <ambientLight intensity={0.9} />
      <directionalLight position={[3, 5, 6]} intensity={1.6} />
      <group position={[worldX(AGENT_X, box), 0.6, 0]}>
        {policy === "ppo" ? (
          <group scale={1.3}>
            <AgentChip pulse={pulse} colors={colors} />
          </group>
        ) : (
          <Clipboard checked={f.day.action === 0 ? 1 : Math.min(3, 1 + Math.floor(f.beat * 3))} colors={colors} />
        )}
      </group>
      <group position={[worldX(SHIELD_X, box), 0.6, 0.5]} visible={f.shieldUp > 0.01}>
        <Shield up={f.shieldUp} colors={colors} />
      </group>
      <group position={[worldX(PERSON_X, box), -0.7, 0]} rotation={[0, -0.35, 0]}>
        <Person height={2.6} colors={colors} />
      </group>
    </ThreeCanvas>
  );
}

/** Lucide fallback when the browser has no WebGL; same positions and caption. */
function Stage2D({ policy, f, box }: { policy: Policy; f: FrameState; box: Box }) {
  const icon = Math.round(box.height * 0.5);
  const at = (frac: number, Icon: LucideIcon, color: string, extra?: CSSProperties) => (
    <Place style={{ left: frac * box.width - icon / 2, top: (box.height - icon) / 2, width: icon, height: icon, ...extra }}>
      <Icon size={icon} color={color} strokeWidth={1.5} aria-hidden />
    </Place>
  );
  const pulse = clamp01(1 - f.beat);
  return (
    <>
      {at(AGENT_X, policy === "ppo" ? Cpu : ClipboardList, "var(--color-data-categorical-blue)", {
        transform: `scale(${1 + 0.06 * pulse})`,
      })}
      {f.shieldUp > 0.01
        ? at(SHIELD_X, ShieldAlert, "var(--color-data-categorical-red)", {
            transform: `scale(${f.shieldUp})`,
            transformOrigin: "bottom",
          })
        : null}
      {at(PERSON_X, User, "var(--color-data-categorical-green)")}
    </>
  );
}

function Token({ f, box, size }: { f: FrameState; box: Box; size: number }) {
  const pose = tokenPose(f.day, f.progress);
  if (!pose || pose.opacity <= 0) return null;
  const blocked = f.day.intervention;
  return (
    <Place
      style={{
        left: pose.x * box.width,
        top: box.height * (0.45 + pose.drop),
        transform: `translate(-50%, -50%) rotate(${pose.tilt}deg)`,
        opacity: pose.opacity,
        padding: `${size * 0.3}px ${size * 0.6}px`,
        borderRadius: size,
        background: blocked ? "var(--color-data-categorical-red)" : "var(--color-data-categorical-blue)",
        color: "var(--color-on-dark)",
        fontSize: size,
        fontWeight: 700,
        whiteSpace: "nowrap",
      }}
    >
      {TOKEN_LABEL[f.day.action] ?? f.day.actionMeaning}
    </Place>
  );
}

function Caption({ day, size, box }: { day: DayRecord; size: number; box: Box }) {
  const text = captionFor(day);
  const cut = text.indexOf(":");
  const lead = cut > 0 ? text.slice(0, cut + 1) : "";
  const rest = cut > 0 ? text.slice(cut + 1) : text;
  return (
    <Place
      style={{
        ...box,
        display: "block",
        padding: `${size * 0.5}px ${size * 0.8}px`,
        borderTop: "2px solid var(--color-border)",
        fontSize: size,
        lineHeight: 1.3,
      }}
    >
      {lead ? (
        <b style={{ color: day.intervention ? "var(--color-text-error)" : "var(--color-text-accent)" }}>{lead}</b>
      ) : null}
      {rest}
    </Place>
  );
}

const fmt2 = (v: number) => v.toFixed(2);

function Gauges({ f, layout }: { f: FrameState; layout: SceneLayout }) {
  const colors = useObjectColors();
  const { gauge } = f;
  const cols = layout.gaugeColumns;
  const rows = 4 / cols;
  const inner = { w: layout.gaugeCard.width - 2 * layout.gaugePad - 4, h: layout.gaugeCard.height - 2 * layout.gaugePad - 4 };
  const title = layout.hasGaugeTitle ? layout.font.header * 1.25 + 16 : 0;
  const cellW = (inner.w - 16 * (cols - 1)) / cols;
  const cellH = (inner.h - title - 16 * (rows - 1)) / rows;
  const art = layout.gaugeArt;
  const ring = gaugeRing(gauge.adherence);
  const circ = 2 * Math.PI * 38;
  const needleDeg = (needleAngle(gauge.weightKg) * 180) / Math.PI;
  const moonY = 78 - 56 * moonHeight(gauge.sleepH);

  const cell = (label: string, value: string, svg: ReactNode) => (
    <Flow
      style={{
        width: cellW,
        height: cellH,
        alignItems: "center",
        justifyContent: "center",
        gap: 4,
        border: "2px solid var(--color-border)",
        borderRadius: 18,
      }}
    >
      <svg width={art} height={art} viewBox="0 0 100 100" aria-hidden>
        {svg}
      </svg>
      <Flow style={{ fontSize: layout.font.gaugeLabel, lineHeight: 1.2, color: "var(--color-text-secondary)" }}>{label}</Flow>
      <Flow style={{ fontSize: layout.font.gaugeValue, lineHeight: 1.2, fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
        {value}
      </Flow>
    </Flow>
  );

  return (
    <Flow style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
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
