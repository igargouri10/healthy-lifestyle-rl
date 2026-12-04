import { Button } from "@astryxdesign/core/Button";
import { Grid, GridSpan } from "@astryxdesign/core/Grid";
import { useMediaQuery } from "@astryxdesign/core/hooks";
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
  Moon,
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
import { aimPhrase } from "../three/poses";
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

/**
 * Number field paired with a slider: typing and -/+ steppers that move by the
 * attribute's step. A valid entry commits on blur or Enter and the caller
 * clamps and snaps it (clampProfile). An empty or unreadable entry reverts to
 * the last valid value: NumberInput would keep the rejected draft, so the
 * field is remounted, which shows the committed value again.
 */
function NumberField({
  label,
  units,
  value,
  range,
  formatValue,
  onChange,
}: {
  label: string;
  units: string;
  value: number;
  range: { min: number; max: number; step: number };
  formatValue: (v: number) => string;
  onChange: (v: number) => void;
}) {
  const [resets, setResets] = useState(0);
  const revertIfInvalid = (text: string) => {
    if (!isNumberText(text)) setResets((n) => n + 1);
  };
  return (
    <NumberInput
      key={resets}
      label={label}
      isLabelHidden
      units={units}
      value={value}
      min={range.min}
      max={range.max}
      step={range.step}
      hasNumberSteppers
      isWheelEnabled={false}
      formatValue={formatValue}
      onChange={onChange}
      onBlur={(e) => revertIfInvalid(e.currentTarget.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") revertIfInvalid(e.currentTarget.value);
      }}
      width="100%"
    />
  );
}

export interface ProfilePanelProps {
  profile: UserProfile;
  seed: number;
  onChange: (profile: UserProfile) => void;
  onSeedChange: (seed: number) => void;
}

export function ProfilePanel({ profile, seed, onChange, onSeedChange }: ProfilePanelProps) {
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

  const object = (kind: AttributeKind, icon: LucideIcon) =>
    threeOn ? (
      <Suspense fallback={<ObjectFallback icon={icon} />}>
        <AttributeView kind={kind} profile={profile} seed={seed} />
      </Suspense>
    ) : null;

  const slider = (
    label: string,
    key: SliderKey,
    formatValue: (v: number) => string,
    field: { label: string; units: string; format: (v: number) => string },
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
          // The card header already shows the value; the formatter still gives
          // the thumb its aria-valuetext with units.
          valueDisplay="none"
          formatValue={formatValue}
          onChange={(v: number) => set({ [key]: v })}
        />
        <NumberField
          label={field.label}
          units={field.units}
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
          valueText={fmtInt.format(profile.age)}
          object={object("age", Calendar)}
          control={slider("Age", "age", fmtAge, { label: "Age in years", units: "years", format: fmtInt.format })}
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
        valueText={fmtHeight(profile.heightCm)}
        object={object("height", Ruler)}
        control={slider("Height", "heightCm", fmtHeight, { label: "Height in cm", units: "cm", format: fmtInt.format })}
      />
      <AttributeCard
        icon={Scale}
        label="Weight"
        valueText={fmtWeight(profile.initialWeightKg)}
        object={object("weight", Scale)}
        control={slider("Weight", "initialWeightKg", fmtWeight, { label: "Weight in kg", units: "kg", format: fmtKg.format })}
      />
      <AttributeCard
        icon={Target}
        label="Goal"
        valueText={GOAL_LABELS[profile.goalType]}
        object={object("goal", Target)}
        caption={<Text type="supporting" color="secondary">{`Aim: ${aimPhrase(profile.goalType)}`}</Text>}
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
        valueText={fmtInt.format(profile.activityBaselineSteps)}
        object={object("steps", Footprints)}
        control={slider("Daily steps", "activityBaselineSteps", fmtSteps, { label: "Daily steps", units: "steps", format: fmtInt.format })}
      />
      <AttributeCard
        icon={Moon}
        label="Sleep"
        valueText={fmtSleep(profile.sleepBaselineH)}
        object={object("sleep", Moon)}
        control={slider("Sleep", "sleepBaselineH", fmtSleep, { label: "Sleep in hours", units: "h", format: (v) => v.toFixed(1) })}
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
