/**
 * Live 3D views for the profile cards. This module (and everything it pulls in
 * from three.js) is loaded with React.lazy. Each view feeds page-side motion
 * (springs, change tweens, a clock) into a pure object component and draws it
 * through a drei <View> into the shared canvas.
 */
import { PerspectiveCamera, View } from "@react-three/drei";
import { invalidate, useFrame } from "@react-three/fiber";
import type { PerspectiveCamera as ThreePerspectiveCamera } from "three";
import { useRef, type ReactNode } from "react";
import type { UserProfile } from "../sim/profiles";
import { useObjectColors, type ObjectColors } from "./colors";
import { bandExtent, GOAL_FIT_W, stepPace } from "./poses";
import { useRedraw } from "./redraw";
import { useChange, useClock, useSmoothed } from "./useSmoothed";
import { Calendar } from "./objects/Calendar";
import { Die } from "./objects/Die";
import { Figures } from "./objects/Figures";
import { Footprints } from "./objects/Footprints";
import { GoalBand, type GoalBandMarkers } from "./objects/GoalBand";
import { HeightRuler } from "./objects/HeightRuler";
import { MoonSky } from "./objects/MoonSky";
import { Scale } from "./objects/Scale";

export type AttributeKind = "age" | "sex" | "height" | "weight" | "goal" | "steps" | "sleep" | "seed";

interface LiveProps {
  profile: UserProfile;
  seed: number;
  colors: ObjectColors;
  /** Goal band only: where each policy ended up, after a run on these inputs. */
  markers?: GoalBandMarkers;
}

function AgeObject({ profile, colors }: LiveProps) {
  useRedraw();
  const { t, previous } = useChange(profile.age, 0.45);
  // The number changes while the page is edge-on, as in the mockup.
  return <Calendar value={t < 0.5 ? previous : profile.age} t={t} colors={colors} />;
}

function SexObject({ profile, colors }: LiveProps) {
  useRedraw();
  const female = useSmoothed(profile.sexCode === 0 ? 1 : 0, { stiffness: 90 });
  return <Figures value={female} colors={colors} />;
}

function HeightObject({ profile, colors }: LiveProps) {
  useRedraw();
  return <HeightRuler value={useSmoothed(profile.heightCm)} colors={colors} />;
}

function WeightObject({ profile, colors }: LiveProps) {
  useRedraw();
  return <Scale value={useSmoothed(profile.initialWeightKg, { stiffness: 140 })} colors={colors} />;
}

function GoalObject({ profile, colors, markers }: LiveProps) {
  useRedraw();
  // The band slides and resizes on a goal change: both ends spring.
  const [lo, hi] = bandExtent(profile.goalType);
  return <GoalBand lo={useSmoothed(lo)} hi={useSmoothed(hi)} markers={markers} colors={colors} />;
}

function StepsObject({ profile, colors }: LiveProps) {
  useRedraw();
  const clock = useClock();
  const pace = stepPace(profile.activityBaselineSteps);
  // Integrate the stride phase so a pace change speeds the prints up without
  // making them jump. Footprints reads phase as t / pace.
  const acc = useRef({ clock, phase: 0 });
  acc.current.phase += (clock - acc.current.clock) / pace;
  acc.current.clock = clock;
  return <Footprints value={profile.activityBaselineSteps} t={acc.current.phase * pace} colors={colors} />;
}

function SleepObject({ profile, colors }: LiveProps) {
  useRedraw();
  return <MoonSky value={useSmoothed(profile.sleepBaselineH)} colors={colors} />;
}

function SeedObject({ seed, colors }: LiveProps) {
  useRedraw();
  const { t } = useChange(seed, 0.8);
  return <Die value={seed} t={t} colors={colors} />;
}

const OBJECTS: Record<AttributeKind, (p: LiveProps) => ReactNode> = {
  age: AgeObject,
  sex: SexObject,
  height: HeightObject,
  weight: WeightObject,
  goal: GoalObject,
  steps: StepsObject,
  sleep: SleepObject,
  seed: SeedObject,
};

/** Scene box every object is built to fit, in scene units. */
const FIT_W = 2.9;
const FIT_H = 2.52;

/**
 * Pulls the camera back when a view is narrow (two cards per row on phones)
 * so the whole object stays in frame and shrinks instead of being cropped.
 * The View sets camera.aspect to its box each frame; this reads it.
 * `fitH` 0 fits the width only (the goal band, whose HTML scale labels line
 * up with the track ends).
 */
function FitCamera({ fitW = FIT_W, fitH = FIT_H }: { fitW?: number; fitH?: number }) {
  useFrame(({ camera }) => {
    const cam = camera as ThreePerspectiveCamera;
    const k = 2 * Math.tan((cam.fov * Math.PI) / 360);
    const z = Math.max(fitH / k, fitW / (k * cam.aspect));
    if (Math.abs(cam.position.z - z) > 1e-3) {
      cam.position.z = z;
      // The canvas draws on demand: ask for one more frame with the new camera.
      invalidate();
    }
  });
  return null;
}

export function AttributeView({
  kind,
  profile,
  seed,
  markers,
}: {
  kind: AttributeKind;
  profile: UserProfile;
  seed: number;
  markers?: GoalBandMarkers;
}) {
  const colors = useObjectColors();
  const Live = OBJECTS[kind];
  return (
    <View style={{ width: "100%", height: "100%" }} data-three-view="">
      <PerspectiveCamera makeDefault position={[0, 0, 4]} fov={35} />
      {kind === "goal" ? <FitCamera fitW={GOAL_FIT_W} fitH={0} /> : <FitCamera />}
      <ambientLight intensity={1.4} />
      <directionalLight position={[2, 4, 5]} intensity={2.2} />
      <Live profile={profile} seed={seed} colors={colors} markers={markers} />
    </View>
  );
}
