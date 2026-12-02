import { LayoutContent, VStack } from "@astryxdesign/core/Layout";
import type { UserProfile } from "../sim/profiles";
import { Masthead } from "../ui/Masthead";
import { ProfilePanel } from "../ui/ProfilePanel";
import { RunPanel, type RunPanelProps } from "../ui/RunPanel";

export interface DashboardProps {
  embed: boolean;
  profile: UserProfile;
  seed: number;
  onProfileChange: (profile: UserProfile) => void;
  onSeedChange: (seed: number) => void;
  run: RunPanelProps["run"];
  onRun: () => void;
}

// Frame, gap and padding come from `astryx template dashboard`. Later tasks fill
// the placeholder regions below (replay, results, about).
export default function Dashboard({ embed, profile, seed, onProfileChange, onSeedChange, run, onRun }: DashboardProps) {
  return (
    <LayoutContent role="main" padding={6}>
      <VStack gap={6}>
        {embed ? null : <Masthead />}
        <VStack gap={6} data-region="profile">
          <ProfilePanel profile={profile} seed={seed} onChange={onProfileChange} onSeedChange={onSeedChange} />
        </VStack>
        <VStack gap={6} data-region="replay">
          <RunPanel run={run} onRun={onRun} />
        </VStack>
        <VStack gap={6} data-region="results" />
        <VStack gap={6} data-region="about" />
      </VStack>
    </LayoutContent>
  );
}
