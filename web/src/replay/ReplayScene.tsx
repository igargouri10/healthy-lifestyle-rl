/**
 * The 60-day replay as a Remotion composition: the stage (agent, safety
 * shield, person and a flying action token), the caption, and the "Today's
 * state" gauges for one policy. Everything is driven by useCurrentFrame(), so
 * the page player and the rendered video (Task 8) show the same frames.
 *
 * This is a video frame, not page layout: sizes are composition units of the
 * 1280 x 720 canvas (the player scales the whole frame), and colours come from
 * the Astryx theme tokens. A frame depends only on its props and the frame
 * number, never on the viewport, so renders are deterministic.
 *
 * layout "full" (the default, and the video's) puts the stage, caption and
 * gauges in the frame side by side. layout "stage" fills the frame with the
 * stage alone (a small day counter in a corner) so it stays legible on a
 * phone; the page then shows CaptionText and GaugeGrid below the player.
 */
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
import { hasWebGL } from "../three/webgl";
import { CaptionText, Flow, GaugeGrid, RESET, type GaugeSizing, type GaugeValues } from "./ScenePanels";
import type { Policy } from "./state";
import { buildTimeline, frameToDay, PAGE_TIMING, SHIELD_RISE_FRAMES, TOKEN_AT_SHIELD, type TimelineOptions } from "./timeline";

// The frame's caption and gauges, also drawn by the page under a stage-only player.
export { CaptionText, GaugeGrid, gaugeValuesOf, type GaugeSizing, type GaugeValues } from "./ScenePanels";

export const COMPOSITION_WIDTH = 1280;
export const COMPOSITION_HEIGHT = 720;

// A type alias, not an interface: Remotion's Player needs props that fit Record<string, unknown>.
export type ReplaySceneProps = {
  episodes: { ppo: EpisodeResult; rule: EpisodeResult };
  policy: Policy;
  timing?: TimelineOptions;
  layout?: ReplayLayout;
  /** WebGL pixel ratio. The video scales the frame up and passes its scale so the 3D stage stays sharp. */
  dpr?: number;
  /**
   * Page only (the video never sets it): the viewer prefers reduced motion. Each
   * day then shows its end state with no tweens: gauges at the day's values,
   * the shield up on a clip day, the token at rest (at the shield if blocked,
   * else at the person).
   */
  reducedMotion?: boolean;
  /** Page only: false once the replay's WebGL context is lost, which switches the stage to its 2D fallback. */
  webgl?: boolean;
};

export type ReplayLayout = "full" | "stage";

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
  gauge: GaugeValues;
  /** 0 to 1 through this day's span (including a clip hold). */
  progress: number;
  /** 0 to 1 through the day's base frames (without the hold). */
  beat: number;
  /** Shield raise, 0 to 1. */
  shieldUp: number;
  /** Reduced motion: show the day's end state, no tweens. */
  still: boolean;
}

function useFrameState(days: DayRecord[], timing: TimelineOptions, still: boolean): FrameState {
  const frame = useCurrentFrame();
  const timeline = useMemo(() => buildTimeline(days, timing), [days, timing]);
  const dayIndex = frameToDay(timeline, frame);
  const day = days[dayIndex];
  const prev = days[Math.max(0, dayIndex - 1)];
  const local = frame - timeline.startFrame[dayIndex];
  const span = timing.framesPerDay + (day.intervention ? timing.clipHoldFrames : 0);
  const beat = still ? 1 : clamp01(local / timing.framesPerDay);
  // Gauges reach the day's values on its last base frame, where seeks land (settledFrame).
  const t = still || dayIndex === 0 ? 1 : clamp01(local / Math.max(1, timing.framesPerDay - 1));
  const shieldUp = !day.intervention
    ? 0
    : still
      ? 1
      : interpolate(local, [0, SHIELD_RISE_FRAMES, span - 4, span], [0, 1, 1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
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
    still,
  };
}

/** Token position (stage-width fraction), lift and opacity for this frame. */
function tokenPose(day: DayRecord, p: number, still: boolean): { x: number; drop: number; tilt: number; opacity: number } | null {
  if (day.action === 0 && !day.intervention) return null;
  // Reduced motion: the token rests where its flight ends.
  if (still) return { x: day.intervention ? SHIELD_X - 0.06 : PERSON_X - 0.08, drop: 0, tilt: 0, opacity: 1 };
  if (!day.intervention) {
    const opacity = p < 0.15 ? p / 0.15 : p > 0.85 ? (1 - p) / 0.15 : 1;
    return { x: lerp(AGENT_X + 0.08, PERSON_X - 0.08, easeInOut(p)), drop: 0, tilt: 0, opacity };
  }
  // Blocked: fly to the shield, bounce back, then fall away.
  if (p < TOKEN_AT_SHIELD) {
    const u = p / TOKEN_AT_SHIELD;
    return { x: lerp(AGENT_X + 0.08, SHIELD_X - 0.06, easeInOut(u)), drop: 0, tilt: 0, opacity: clamp01(u / 0.3) };
  }
  if (p < 0.42) {
    const u = (p - 0.3) / 0.12;
    return { x: lerp(SHIELD_X - 0.06, SHIELD_X - 0.1, u), drop: -0.04 * Math.sin(Math.PI * u), tilt: -12 * u, opacity: 1 };
  }
  const u = (p - 0.42) / 0.58;
  return { x: SHIELD_X - 0.1 - 0.03 * u, drop: 0.35 * u * u, tilt: -12 - 18 * u, opacity: clamp01(1 - u * 1.4) };
}

/** Absolutely placed box inside the frame, in composition units. */
function Place({ style, children }: { style: CSSProperties; children?: ReactNode }) {
  return <AbsoluteFill style={{ ...RESET, ...style }}>{children}</AbsoluteFill>;
}

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const PAD = 32;
const GAP = 24;
const INNER_H = COMPOSITION_HEIGHT - 2 * PAD;
const INNER_W = COMPOSITION_WIDTH - 2 * PAD;
const STAGE_W = 780;

/** layout "full": stage card left, gauge card right. */
const FULL = {
  stageCard: { left: PAD, top: PAD, width: STAGE_W, height: INNER_H },
  gaugeCard: { left: PAD + STAGE_W + GAP, top: PAD, width: INNER_W - STAGE_W - GAP, height: INNER_H },
  header: 72,
  captionBand: 120,
  gaugePad: 24,
  font: { header: 26, day: 40, caption: 26, token: 22 },
};

const FULL_GAUGES: GaugeSizing = {
  columns: 2,
  art: 110,
  label: 22,
  value: 32,
  gap: 16,
  cellPadding: 8,
  border: "2px solid var(--color-border)",
  radius: 18,
};

/** layout "stage": the stage fills the frame; type is large because phones scale it to about a quarter. */
const STAGE_ONLY = { header: 96, font: { day: 52, token: 46 } };

const CARD: CSSProperties = {
  background: "var(--color-background-surface)",
  border: "2px solid var(--color-border)",
  borderRadius: 24,
  overflow: "hidden",
};

export function ReplayScene({
  episodes,
  policy,
  timing = PAGE_TIMING,
  layout = "full",
  dpr,
  reducedMotion = false,
  webgl = true,
}: ReplaySceneProps) {
  const days = episodes[policy].days;
  const f = useFrameState(days, timing, reducedMotion);
  const use3D = webgl && hasWebGL();
  const AgentIcon = policy === "ppo" ? Cpu : ClipboardList;
  const dayText = `Day ${f.dayIndex + 1} / ${days.length}`;
  const frameStyle: CSSProperties = {
    background: "var(--color-background-body)",
    fontFamily: "var(--font-family-body)",
    color: "var(--color-text-primary)",
  };

  if (layout === "stage") {
    const stage: Box = { left: 0, top: 0, width: COMPOSITION_WIDTH, height: COMPOSITION_HEIGHT };
    const { header, font } = STAGE_ONLY;
    return (
      <AbsoluteFill style={frameStyle}>
        <Place style={{ ...stage, background: "var(--color-background-muted)" }}>
          {use3D ? <Stage3D policy={policy} f={f} box={stage} dpr={dpr} /> : <Stage2D policy={policy} f={f} box={stage} />}
          <Token f={f} box={stage} size={font.token} />
        </Place>
        <Place
          style={{
            left: 24,
            top: 24,
            height: header,
            padding: "0 28px",
            flexDirection: "row",
            alignItems: "center",
            gap: 16,
            borderRadius: header,
            background: "var(--color-background-surface)",
            fontSize: font.day,
            fontWeight: 800,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          <AgentIcon size={font.day} color="var(--color-icon-secondary)" aria-hidden />
          {dayText}
        </Place>
      </AbsoluteFill>
    );
  }

  const { stageCard, gaugeCard, font } = FULL;
  const stage: Box = {
    left: 0,
    top: FULL.header,
    width: stageCard.width,
    height: stageCard.height - FULL.header - FULL.captionBand,
  };
  return (
    <AbsoluteFill style={frameStyle}>
      <Place style={{ ...stageCard, ...CARD }}>
        <Place style={{ left: 28, top: 0, width: stageCard.width - 56, height: FULL.header, flexDirection: "row", alignItems: "center", gap: 14 }}>
          <AgentIcon size={font.header * 1.2} color="var(--color-icon-secondary)" aria-hidden />
          <Flow style={{ fontSize: font.header, fontWeight: 700, color: "var(--color-text-secondary)" }}>{POLICY_LABEL[policy]}</Flow>
          <Flow style={{ marginLeft: "auto", fontSize: font.day, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{dayText}</Flow>
        </Place>
        <Place style={{ ...stage, background: "var(--color-background-muted)" }}>
          {use3D ? <Stage3D policy={policy} f={f} box={stage} dpr={dpr} /> : <Stage2D policy={policy} f={f} box={stage} />}
          <Token f={f} box={stage} size={font.token} />
        </Place>
        <Place
          style={{
            left: 0,
            top: stage.top + stage.height,
            width: stageCard.width,
            height: FULL.captionBand,
            display: "block",
            padding: `${font.caption * 0.5}px ${font.caption * 0.8}px`,
            borderTop: "2px solid var(--color-border)",
            fontSize: font.caption,
            lineHeight: 1.3,
          }}
        >
          <CaptionText day={f.day} />
        </Place>
      </Place>
      <Place style={{ ...gaugeCard, ...CARD, padding: FULL.gaugePad, gap: 16 }}>
        <Flow style={{ fontSize: font.header, fontWeight: 700, color: "var(--color-text-secondary)" }}>Today's state</Flow>
        <GaugeGrid values={f.gauge} sizing={FULL_GAUGES} />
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

function Stage3D({ policy, f, box, dpr }: { policy: Policy; f: FrameState; box: Box; dpr?: number }) {
  const colors = useObjectColors();
  const pulse = clamp01(1 - f.beat);
  return (
    <ThreeCanvas
      width={box.width}
      height={box.height}
      camera={{ position: [0, 0.6, CAMERA_Z], fov: FOV }}
      gl={{ alpha: true, antialias: true }}
      dpr={dpr}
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
  const pose = tokenPose(f.day, f.progress, f.still);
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

