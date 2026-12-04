import { LayoutContent, VStack } from "@astryxdesign/core/Layout";
import { lazy, Suspense } from "react";
import type { UserProfile } from "../sim/profiles";
import { Masthead } from "../ui/Masthead";
import { ProfilePanel, type ProfileResult } from "../ui/ProfilePanel";
import { About } from "../ui/About";
import { Intro } from "../ui/Intro";
import { RunPanel, type RunPanelProps } from "../ui/RunPanel";

// Stats, charts and the table render only after a run: keep them out of the entry chunk.
const Results = lazy(() => import("../results/Results"));

export interface DashboardProps {
  embed: boolean;
  profile: UserProfile;
  seed: number;
  onProfileChange: (profile: UserProfile) => void;
  onSeedChange: (seed: number) => void;
  run: RunPanelProps["run"];
  onRun: () => void;
  /** The run's result while it matches the current inputs (goal band markers). */
  profileResult?: ProfileResult;
}

// Frame, gap and padding come from `astryx template dashboard`. Later tasks fill
// the placeholder regions below (replay, results, about).
export default function Dashboard({
  embed,
  profile,
  seed,
  onProfileChange,
  onSeedChange,
  run,
  onRun,
  profileResult,
}: DashboardProps) {
  return (
    <LayoutContent role="main" padding={6}>
      <VStack gap={6}>
        {embed ? null : <Masthead />}
        <Intro />
        <VStack gap={6} data-region="profile">
          <ProfilePanel
            profile={profile}
            seed={seed}
            onChange={onProfileChange}
            onSeedChange={onSeedChange}
            result={profileResult}
          />
        </VStack>
        <VStack gap={6} data-region="replay">
          <RunPanel run={run} onRun={onRun} />
        </VStack>
        <VStack gap={6} data-region="results">
          {run.result ? (
            <Suspense fallback={null}>
              <Results ppo={run.result.ppo} rule={run.result.rule} />
            </Suspense>
          ) : null}
        </VStack>
        {embed ? null : (
          <VStack gap={6} data-region="about">
            <About />
          </VStack>
        )}
      </VStack>
    </LayoutContent>
  );
}
