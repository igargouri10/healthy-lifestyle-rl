import { Button } from "@astryxdesign/core/Button";
import { Grid, GridSpan } from "@astryxdesign/core/Grid";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { IconButton } from "@astryxdesign/core/IconButton";
import { InfoTip } from "@astryxdesign/core/InfoTip";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Slider } from "@astryxdesign/core/Slider";
import { Text } from "@astryxdesign/core/Text";
import {
  Calendar,
  Dices,
  Footprints,
  Minus,
  Moon,
  Plus,
  Ruler,
  Scale,
  Target,
  User,
  type LucideIcon,
} from "lucide-react";
import { lazy, Suspense, useState, type ReactNode } from "react";
import { GOAL_TYPES, type GoalType, type UserProfile } from "../sim/profiles";
import { ATTRIBUTE_RANGES, clampProfile, profileFromPersona } from "../state/profile";
import type { AttributeKind } from "../three/AttributeViews";
import { useThreeEnabled } from "../three/ThreeStage";
import type { EpisodeResult } from "../rollout";
import type { GoalBandMarkers } from "../three/objects/GoalBand";
import { aimPhrase, GOAL_TRACK_INSET, trackX, weeklyChangeKg } from "../three/poses";
import { AttributeCard, ObjectFallback } from "./AttributeCard";

// three.js and the object modules load in their own chunk, only when WebGL is on.
const AttributeView = lazy(() => import("../three/AttributeViews").then((m) => ({ default: m.AttributeView })));

export const GOAL_LABELS: Record<GoalType, string> = {
  maintenance: "Maintenance",
  general_wellness: "General wellness",
  activity_consistency: "Activity consistency",
  gradual_management: "Gradual weight management",
  performance_support: "Performance support",
};

const SCENARIO_HELP =
  "Each number is a different but repeatable run of the simulator's random daily ups and downs. Same number, same days — so you can compare fairly or share a result.";

const GOAL_OPTIONS = GOAL_TYPES.map((g) => ({ value: g, label: GOAL_LABELS[g] }));

const fmtInt = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const fmtKg = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

type SliderKey = "age" | "heightCm" | "initialWeightKg" | "activityBaselineSteps" | "sleepBaselineH";

/** True when typed text reads as a number (grouping commas allowed). */
function isNumberText(text: string): boolean {
  const t = text.replace(/,/g, "").trim();
  return t !== "" && Number.isFinite(Number(t));
}

const fmtStep = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });

/**
 * Number field paired with a slider, flanked by "−" and "+" buttons that move
 * one step of the attribute (disabled at its min and max). A typed value
 * commits on blur or Enter and the caller clamps and snaps it (clampProfile).
 * An empty or unreadable entry reverts to the last valid value: NumberInput
 * would keep the rejected draft, so the field is remounted, which shows the
 * committed value again.
 */
function NumberField({
  label,
  noun,
  value,
  range,
  formatValue,
  onChange,
}: {
  /** Accessible name with the unit, e.g. "Weight in kg". */
  label: string;
  /** Lower-case name for the step buttons, e.g. "weight". */
  noun: string;
  value: number;
  range: { min: number; max: number; step: number };
  formatValue: (v: number) => string;
  onChange: (v: number) => void;
}) {
  const [resets, setResets] = useState(0);
  const revertIfInvalid = (text: string) => {
    if (!isNumberText(text)) setResets((n) => n + 1);
  };
  const by = fmtStep.format(range.step);
  return (
    // Tight gap: at 375 px a half-width card leaves about 70 px for the field.
    <HStack gap={0.5} align="center">
      <IconButton
        label={`Decrease ${noun} by ${by}`}
        icon={<Minus />}
        size="sm"
        isDisabled={value <= range.min}
        onClick={() => onChange(value - range.step)}
      />
      <NumberInput
        key={resets}
        label={label}
        isLabelHidden
        size="sm"
        value={value}
        min={range.min}
        max={range.max}
        step={range.step}
        isWheelEnabled={false}
        formatValue={formatValue}
        onChange={onChange}
        onBlur={(e) => revertIfInvalid(e.currentTarget.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") revertIfInvalid(e.currentTarget.value);
        }}
        width="100%"
      />
      <IconButton
        label={`Increase ${noun} by ${by}`}
        icon={<Plus />}
        size="sm"
        isDisabled={value >= range.max}
        onClick={() => onChange(value + range.step)}
      />
    </HStack>
  );
}

/** Both policies' episodes for the current inputs. */
export interface ProfileResult {
  ppo: EpisodeResult;
  rule: EpisodeResult;
}

/** Average weekly weight change of an episode, (final - start) / days x 7, in kg. */
function episodeWeeklyChange(ep: EpisodeResult): number {
  const last = ep.days[ep.days.length - 1];
  return last ? weeklyChangeKg(ep.startWeightKg, last.weightKg, ep.days.length) : 0;
}

/** Goal-band marker positions (track units, clamped to the track) for a result. */
export function goalMarkers(result: ProfileResult): GoalBandMarkers {
  return { ppo: trackX(episodeWeeklyChange(result.ppo)), rule: trackX(episodeWeeklyChange(result.rule)) };
}

/** Key for the goal band's markers, each triangle in its policy's chart colour. */
function MarkerLegend() {
  const tri = (color: string) => (
    <Text aria-hidden style={{ color }}>
      ▲
    </Text>
  );
  return (
    <Text type="supporting" color="secondary" data-testid="goal-legend">
      {tri("var(--color-data-categorical-blue)")} PPO {tri("var(--color-data-categorical-orange)")} Rule-based:
      average weekly change in the last run
    </Text>
  );
}

/**
 * Scale under the goal band's 3D view: labels under the track's left end,
 * centre and right end. The view's camera fits the track to all but
 * GOAL_TRACK_INSET of the width at each side, so the labels line up.
 */
function GoalScale() {
  return (
    <VStack hAlign="center" aria-hidden>
      <Grid columns={3} width={`${(1 - 2 * GOAL_TRACK_INSET) * 100}%`}>
        <VStack hAlign="start">
          <Text type="supporting" color="secondary" hasTabularNumbers>
            −0.5 kg
          </Text>
        </VStack>
        <VStack hAlign="center">
          <Text type="supporting" color="secondary" hasTabularNumbers>
            0
          </Text>
        </VStack>
        <VStack hAlign="end">
          <Text type="supporting" color="secondary" hasTabularNumbers>
            +0.5 kg
          </Text>
        </VStack>
      </Grid>
    </VStack>
  );
}

export interface ProfilePanelProps {
  profile: UserProfile;
  seed: number;
  onChange: (profile: UserProfile) => void;
  onSeedChange: (seed: number) => void;
  /** The last run's result, only while it matches these inputs: draws the goal band's markers. */
  result?: ProfileResult;
}

export function ProfilePanel({ profile, seed, onChange, onSeedChange, result }: ProfilePanelProps) {
  const threeOn = useThreeEnabled();
  // At 480 px and below the grid has two columns, too narrow for "Female" in the
  // Sex control. Age and Sex then take a full row each (no hole in the grid).
  const isPhone = useMediaQuery("(max-width: 480px)");
  const fullRowOnPhone = (card: ReactNode) => (isPhone ? <GridSpan columns="full">{card}</GridSpan> : card);
  const set = (patch: Partial<UserProfile>) => onChange(clampProfile({ ...profile, ...patch }));
  const setSeed = (n: number) => {
    const { min, max } = ATTRIBUTE_RANGES.seed;
    onSeedChange(Math.min(max, Math.max(min, Math.trunc(Number.isFinite(n) ? n : min))));
  };
  const rollSeed = () => onSeedChange(Math.floor(Math.random() * (ATTRIBUTE_RANGES.seed.max + 1)));

  const markers = result ? goalMarkers(result) : undefined;
  const object = (kind: AttributeKind, icon: LucideIcon) =>
    threeOn ? (
      <Suspense fallback={<ObjectFallback icon={icon} />}>
        <AttributeView kind={kind} profile={profile} seed={seed} markers={kind === "goal" ? markers : undefined} />
      </Suspense>
    ) : null;

  const slider = (
    label: string,
    key: SliderKey,
    formatValue: (v: number) => string,
    field: { label: string; noun: string; format: (v: number) => string },
  ) => {
    const { min, max, step } = ATTRIBUTE_RANGES[key];
    return (
      <VStack gap={2}>
        <Slider
          label={label}
          isLabelHidden
          value={profile[key]}
          min={min}
          max={max}
          step={step}
          // The number field below shows the value; the formatter still gives
          // the thumb its aria-valuetext with units.
          valueDisplay="none"
          formatValue={formatValue}
          onChange={(v: number) => set({ [key]: v })}
        />
        <NumberField
          label={field.label}
          noun={field.noun}
          value={profile[key]}
          range={ATTRIBUTE_RANGES[key]}
          formatValue={field.format}
          onChange={(v) => set({ [key]: v })}
        />
      </VStack>
    );
  };

  const fmtAge = (v: number) => `${fmtInt.format(v)} years`;
  const fmtHeight = (v: number) => `${fmtInt.format(v)} cm`;
  const fmtWeight = (v: number) => `${fmtKg.format(v)} kg`;
  const fmtSteps = (v: number) => `${fmtInt.format(v)} steps`;
  const fmtSleep = (v: number) => `${v.toFixed(1)} h`;

  return (
    // minWidth 140 gives 2 columns at 375 px (327 px of content), 4 on desktop.
    <Grid columns={{ minWidth: 140, max: 4 }} gap={3}>
      {fullRowOnPhone(
        <AttributeCard
          icon={Calendar}
          label="Age"
          unitText="years"
          object={object("age", Calendar)}
          control={slider("Age", "age", fmtAge, { label: "Age in years", noun: "age", format: fmtInt.format })}
        />,
      )}
      {fullRowOnPhone(
        <AttributeCard
          icon={User}
          label="Sex"
          valueText={profile.sexCode === 0 ? "Female" : "Male"}
          object={object("sex", User)}
          control={
            <SegmentedControl
              label="Sex"
              layout="fill"
              value={String(profile.sexCode)}
              onChange={(v) => set({ sexCode: v === "1" ? 1 : 0 })}
            >
              <SegmentedControlItem value="0" label="Female" />
              <SegmentedControlItem value="1" label="Male" />
            </SegmentedControl>
          }
        />,
      )}
      <AttributeCard
        icon={Ruler}
        label="Height"
        unitText="cm"
        object={object("height", Ruler)}
        control={slider("Height", "heightCm", fmtHeight, { label: "Height in cm", noun: "height", format: fmtInt.format })}
      />
      <AttributeCard
        icon={Scale}
        label="Weight"
        unitText="kg"
        object={object("weight", Scale)}
        control={slider("Weight", "initialWeightKg", fmtWeight, { label: "Weight in kg", noun: "weight", format: fmtKg.format })}
      />
      <AttributeCard
        icon={Target}
        label="Goal"
        valueText={GOAL_LABELS[profile.goalType]}
        object={object("goal", Target)}
        caption={
          <VStack gap={1}>
            {threeOn ? <GoalScale /> : null}
            <Text type="supporting" color="secondary">{`Aim: ${aimPhrase(profile.goalType)}`}</Text>
            {result ? <MarkerLegend /> : null}
          </VStack>
        }
        control={
          <Selector
            label="Goal"
            isLabelHidden
            width="100%"
            options={GOAL_OPTIONS}
            value={profile.goalType}
            onChange={(v) => {
              // A goal is a persona: choosing one fills in all of its values, as ?goal= does.
              if (v && (GOAL_TYPES as readonly string[]).includes(v)) onChange(profileFromPersona(v as GoalType));
            }}
          />
        }
      />
      <AttributeCard
        icon={Footprints}
        label="Daily steps"
        unitText="steps"
        object={object("steps", Footprints)}
        control={slider("Daily steps", "activityBaselineSteps", fmtSteps, { label: "Daily steps", noun: "daily steps", format: fmtInt.format })}
      />
      <AttributeCard
        icon={Moon}
        label="Sleep"
        unitText="hours"
        object={object("sleep", Moon)}
        control={slider("Sleep", "sleepBaselineH", fmtSleep, { label: "Sleep in hours", noun: "sleep", format: (v) => v.toFixed(1) })}
      />
      <AttributeCard
        icon={Dices}
        label="Scenario #"
        labelAddon={<InfoTip content="Also called a random seed." label="About Scenario #" size="xsm" />}
        valueText={String(seed)}
        object={object("seed", Dices)}
        control={
          <HStack gap={2} align="end">
            <NumberInput
              label="Scenario #"
              isLabelHidden
              isIntegerOnly
              min={ATTRIBUTE_RANGES.seed.min}
              max={ATTRIBUTE_RANGES.seed.max}
              value={seed}
              onChange={setSeed}
              width="100%"
            />
            <Button
              label="Roll a new scenario"
              icon={<Dices />}
              isIconOnly
              tooltip="Roll a new scenario"
              onClick={rollSeed}
            />
          </HStack>
        }
        help={<Text type="supporting" color="secondary">{SCENARIO_HELP}</Text>}
      />
    </Grid>
  );
}
