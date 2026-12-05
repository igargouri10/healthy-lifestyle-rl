/**
 * Profile scene (4-14 s): the eight attribute cards of the live page, filled
 * in one after another with the video persona's real values. Each card lights
 * up on its turn, its slider runs to the value and its 3D object animates in
 * (calendar flip, ruler growth, needle swing, goal band growing, ...). Every value
 * is a function of the frame; the 3D objects render through @remotion/three.
 */
import { Badge } from "@astryxdesign/core/Badge";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Slider } from "@astryxdesign/core/Slider";
import { Text } from "@astryxdesign/core/Text";
import { ThreeCanvas } from "@remotion/three";
import { Calendar as CalendarIcon, Dices, Footprints as FootprintsIcon, Moon, Ruler, Scale as ScaleIcon, Target as TargetIcon, User, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { UserProfile } from "../sim/profiles";
import { ATTRIBUTE_RANGES } from "../state/profile";
import { bandExtent } from "../three/poses";
import { useObjectColors, type ObjectColors } from "../three/colors";
import { Calendar } from "../three/objects/Calendar";
import { Die } from "../three/objects/Die";
import { Figures } from "../three/objects/Figures";
import { Footprints } from "../three/objects/Footprints";
import { HeightRuler } from "../three/objects/HeightRuler";
import { MoonSky } from "../three/objects/MoonSky";
import { Scale } from "../three/objects/Scale";
import { GoalBand } from "../three/objects/GoalBand";
import { hasWebGL } from "../three/webgl";
import { AttributeCard } from "../ui/AttributeCard";
import { GOAL_LABELS } from "../ui/ProfilePanel";
import { PageFrame, Reveal } from "./PageFrame";

const SCALE = 1.75;
/** First card's turn and the gap between turns, in scene frames. */
const FIRST_TURN = 20;
const TURN_GAP = 30;
const TURN_FRAMES = 26;

/** 3D view size inside a card (virtual page pixels; the card's object box is 7.5rem tall). */
const OBJ_W = 200;
const OBJ_H = 120;
/** Scene box every object is built to fit (as in AttributeViews). */
const FIT_W = 2.9;
const FIT_H = 2.52;
const FOV = 35;
const K = 2 * Math.tan((FOV * Math.PI) / 360);
const CAMERA_Z = Math.max(FIT_H / K, FIT_W / (K * (OBJ_W / OBJ_H)));

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const snapTo = (v: number, step: number) => Math.round(v / step) * step;
const fmtInt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const fmtKg = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const noop = () => {};

function ObjectCanvas({ children }: { children: ReactNode }) {
  return (
    <ThreeCanvas
      width={OBJ_W}
      height={OBJ_H}
      dpr={SCALE}
      camera={{ position: [0, 0, CAMERA_Z], fov: FOV }}
      gl={{ alpha: true, antialias: true }}
    >
      <ambientLight intensity={1.4} />
      <directionalLight position={[2, 4, 5]} intensity={2.2} />
      {children}
    </ThreeCanvas>
  );
}

type SliderKey = "age" | "heightCm" | "initialWeightKg" | "activityBaselineSteps" | "sleepBaselineH";

/** One attribute: how it shows its value, control and object at fill progress p (0 to 1). */
interface Item {
  icon: LucideIcon;
  label: string;
  valueText: (p: number) => string;
  control: (p: number) => ReactNode;
  object: (p: number, seconds: number, colors: ObjectColors) => ReactNode;
}

function sliderItem(
  profile: UserProfile,
  key: SliderKey,
  icon: LucideIcon,
  label: string,
  format: (v: number) => string,
  object: (v: number, p: number, seconds: number, colors: ObjectColors) => ReactNode,
): Item {
  const { min, max, step } = ATTRIBUTE_RANGES[key];
  const at = (p: number) => Math.min(max, Math.max(min, snapTo(lerp(min, profile[key], p) - min, step) + min));
  return {
    icon,
    label,
    valueText: (p) => format(at(p)),
    control: (p) => (
      <Slider label={label} isLabelHidden value={at(p)} min={min} max={max} step={step} valueDisplay="none" onChange={noop} />
    ),
    object: (p, s, c) => object(lerp(min, profile[key], p), p, s, c),
  };
}

function items(profile: UserProfile, seed: number): Item[] {
  const female = profile.sexCode === 0;
  return [
    sliderItem(profile, "age", CalendarIcon, "Age", (v) => fmtInt.format(v), (_v, p, _s, c) => (
      // The page swaps the number while the page is edge-on (t = 0.5).
      <Calendar value={p < 0.5 ? ATTRIBUTE_RANGES.age.min : profile.age} t={p} colors={c} />
    )),
    {
      icon: User,
      label: "Sex",
      valueText: (p) => (p < 0.5 ? "—" : female ? "Female" : "Male"),
      control: () => (
        <SegmentedControl label="Sex" layout="fill" value={String(profile.sexCode)} onChange={noop}>
          <SegmentedControlItem value="0" label="Female" />
          <SegmentedControlItem value="1" label="Male" />
        </SegmentedControl>
      ),
      object: (p, _s, c) => <Figures value={lerp(0.5, female ? 1 : 0, p)} colors={c} />,
    },
    sliderItem(profile, "heightCm", Ruler, "Height", (v) => `${fmtInt.format(v)} cm`, (v, _p, _s, c) => (
      <HeightRuler value={v} colors={c} />
    )),
    sliderItem(profile, "initialWeightKg", ScaleIcon, "Weight", (v) => `${fmtKg.format(v)} kg`, (v, _p, _s, c) => (
      <Scale value={v} colors={c} />
    )),
    {
      icon: TargetIcon,
      label: "Goal",
      valueText: () => GOAL_LABELS[profile.goalType],
      control: () => (
        <Selector
          label="Goal"
          isLabelHidden
          width="100%"
          options={[{ value: profile.goalType, label: GOAL_LABELS[profile.goalType] }]}
          value={profile.goalType}
          onChange={noop}
        />
      ),
      object: (p, _s, c) => {
        // The band grows out from 0 kg/week to the goal's extent.
        const [lo, hi] = bandExtent(profile.goalType);
        return <GoalBand lo={lo * p} hi={hi * p} colors={c} />;
      },
    },
    sliderItem(profile, "activityBaselineSteps", FootprintsIcon, "Daily steps", (v) => fmtInt.format(v), (v, _p, s, c) => (
      <Footprints value={v} t={s} colors={c} />
    )),
    sliderItem(profile, "sleepBaselineH", Moon, "Sleep", (v) => `${v.toFixed(1)} h`, (v, _p, _s, c) => (
      <MoonSky value={v} colors={c} />
    )),
    {
      icon: Dices,
      label: "Scenario #",
      valueText: () => String(seed),
      control: () => (
        <NumberInput label="Scenario #" isLabelHidden isIntegerOnly value={seed} onChange={noop} width="100%" />
      ),
      object: (p, _s, c) => <Die value={seed} t={p} colors={c} />,
    },
  ];
}

export function ProfileScene({ profile, seed }: { profile: UserProfile; seed: number }) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const colors = useObjectColors();
  const webgl = hasWebGL();
  return (
    <PageFrame scale={SCALE}>
      <Reveal at={2}>
        <HStack gap={3} align="center" justify="between">
          <VStack gap={1}>
            <Heading level={2}>Fill in a simulated person</Heading>
            <Text color="secondary">The persona the agent was trained on. These are the exact values the replay uses.</Text>
          </VStack>
          <Badge variant="info" label={`${GOAL_LABELS[profile.goalType]} persona · scenario #${seed}`} />
        </HStack>
      </Reveal>
      <Grid columns={4} gap={3}>
        {items(profile, seed).map((item, i) => {
          const local = frame - (FIRST_TURN + i * TURN_GAP);
          const on = local >= 0;
          const p = on ? spring({ frame: local, fps, durationInFrames: TURN_FRAMES, config: { damping: 200 } }) : 0;
          const lit = on ? Math.min(1, local / 8) : 0;
          const pop = 0.7 + 0.3 * p;
          return (
            <VStack key={item.label} style={{ opacity: 0.35 + 0.65 * lit, transform: `translateY(${(1 - lit) * 10}px)` }}>
              <AttributeCard
                icon={item.icon}
                label={item.label}
                valueText={on ? item.valueText(p) : "—"}
                control={item.control(p)}
                object={
                  webgl && on ? (
                    <ObjectCanvas>
                      <group scale={pop}>{item.object(p, local / fps, colors)}</group>
                    </ObjectCanvas>
                  ) : null
                }
              />
            </VStack>
          );
        })}
      </Grid>
    </PageFrame>
  );
}
