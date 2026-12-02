import { Layout } from "@astryxdesign/core/Layout";
import { Theme } from "@astryxdesign/core/theme";
import { useEffect, useRef, useState } from "react";
import { defaultThemeSlug, themes } from "./astryx-themes";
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
  const { run, ...runState } = useRun();
  const { status, result } = runState;

  // ?autorun=1 runs once, as soon as the model is ready.
  const autoran = useRef(false);
  useEffect(() => {
    if (!params.autorun || autoran.current || status !== "ready") return;
    autoran.current = true;
    run(profile, seed);
  }, [params.autorun, status, run, profile, seed]);

  // Changing an input while a result is showing reruns (debounced, so a
  // slider drag runs once when it settles). The latest run wins in useRun.
  const hasResult = useRef(false);
  hasResult.current = result !== undefined;
  useEffect(() => {
    if (!hasResult.current) return;
    const id = setTimeout(() => run(profile, seed), RERUN_DELAY_MS);
    return () => clearTimeout(id);
  }, [profile, seed, run]);
  return (
    <Theme theme={themes[defaultThemeSlug]}>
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
            />
          }
        />
      </ThreeStage>
    </Theme>
  );
}
