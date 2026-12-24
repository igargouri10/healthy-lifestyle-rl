import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Heading, Text } from "@astryxdesign/core/Text";
import { Play } from "lucide-react";
import { lazy, Suspense, useEffect } from "react";
import { Magnetic } from "../motion/pointer";
import type { RunState } from "../state/useRun";

// Remotion, three.js and the scene load in their own chunk.
const loadPlayer = () => import("../replay/ReplayPlayer");
const ReplayPlayer = lazy(loadPlayer);

/** Fixed width cap so the 16:9 replay never grows taller than a laptop screen. */
const REPLAY_MAX_WIDTH = "calc(var(--spacing-12) * 24)";

export interface RunPanelProps {
  run: Omit<RunState, "run">;
  onRun: () => void;
}

export function RunPanel({ run, onRun }: RunPanelProps) {
  const { status, error, result } = run;

  // Fetch the replay chunk while the viewer is still choosing a profile.
  useEffect(() => {
    if (status === "ready") void loadPlayer();
  }, [status]);

  const loading = (
    <HStack gap={2} align="center">
      <Spinner size="sm" aria-label="Loading the replay" />
      <Text color="secondary">Loading the replay…</Text>
    </HStack>
  );

  return (
    <VStack gap={4} maxWidth={REPLAY_MAX_WIDTH}>
      <HStack gap={3} align="center" justify="between" wrap="wrap">
        <VStack gap={1}>
          <Heading level={2}>60-day replay</Heading>
          <Text color="secondary">Both policies plan 60 days for this profile from the same seed.</Text>
        </VStack>
        <Magnetic>
          <Button
            label={status === "loading-model" ? "Loading the model…" : "Run 60-day simulation"}
            variant="primary"
            icon={<Icon icon={Play} />}
            isLoading={status === "loading-model" || status === "running"}
            isDisabled={status === "error"}
            onClick={onRun}
          />
        </Magnetic>
      </HStack>
      {status === "error" ? (
        <Banner
          status="error"
          title="The replay is unavailable."
          description={`${error ?? "Something went wrong."} The profile controls above still work.`}
        />
      ) : null}
      {result ? (
        <Suspense fallback={loading}>
          <ReplayPlayer result={result} />
        </Suspense>
      ) : status === "error" ? null : (
        <Text color="secondary">Press Run to watch each day: what the agent chose, and when the safety layer stepped in.</Text>
      )}
    </VStack>
  );
}
