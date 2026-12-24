import { LayerProvider } from "@astryxdesign/core/Layer";
import { Layout } from "@astryxdesign/core/Layout";
import { Theme } from "@astryxdesign/core/theme";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { defaultThemeSlug, themes } from "./astryx-themes";
import { usePressedKeys } from "./motion/pointer";
import Dashboard from "./pages/Dashboard";
import type { UserProfile } from "./sim/profiles";
import { profileFromPersona, type AppParams } from "./state/profile";
import { useRun } from "./state/useRun";
import { ThreeStage } from "./three/ThreeStage";
import { Disclaimer } from "./ui/Disclaimer";

const RERUN_DELAY_MS = 300;

export function App({ params }: { params: AppParams }) {
  const [profile, setProfile] = useState<UserProfile>(() => profileFromPersona(params.goal));
  const [seed, setSeed] = useState(params.seed);
  const { run: runNow, ...runState } = useRun();
  const { status, result } = runState;
  usePressedKeys();

  // Set by the first run (a click or ?autorun=1). From then on an input change
  // reruns, even while that first run is still in flight.
  const started = useRef(false);
  if (result !== undefined) started.current = true;
  // The inputs of the latest run requested. useRun drops a stale run's
  // result, so a result that arrives belongs to these inputs.
  const requested = useRef<{ profile: UserProfile; seed: number } | null>(null);
  const run = useCallback(
    (p: UserProfile, s: number) => {
      started.current = true;
      requested.current = { profile: p, seed: s };
      runNow(p, s);
    },
    [runNow],
  );
  const resultInputs = useMemo(() => (result ? requested.current : null), [result]);
  // The goal band shows the result's markers only until an input changes.
  const profileResult =
    result && resultInputs?.profile === profile && resultInputs.seed === seed ? result : undefined;

  // ?autorun=1 runs once, as soon as the model is ready.
  const autoran = useRef(false);
  useEffect(() => {
    if (!params.autorun || autoran.current || status !== "ready") return;
    autoran.current = true;
    run(profile, seed);
  }, [params.autorun, status, run, profile, seed]);

  // Changing an input after a run has started reruns (debounced, so a slider
  // drag runs once when it settles). The latest run wins in useRun.
  useEffect(() => {
    if (!started.current) return;
    const id = setTimeout(() => run(profile, seed), RERUN_DELAY_MS);
    return () => clearTimeout(id);
  }, [profile, seed, run]);
  return (
    <Theme theme={themes[defaultThemeSlug]}>
      <LayerProvider>
        <ThreeStage>
          <Layout
            height="fill"
            header={<Disclaimer />}
            content={
              <Dashboard
                embed={params.embed}
                profile={profile}
                seed={seed}
                onProfileChange={setProfile}
                onSeedChange={setSeed}
                run={runState}
                onRun={() => run(profile, seed)}
                profileResult={profileResult}
              />
            }
          />
        </ThreeStage>
      </LayerProvider>
    </Theme>
  );
}
