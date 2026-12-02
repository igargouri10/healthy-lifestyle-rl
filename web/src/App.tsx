import { Layout } from "@astryxdesign/core/Layout";
import { Theme } from "@astryxdesign/core/theme";
import { useState } from "react";
import { defaultThemeSlug, themes } from "./astryx-themes";
import Dashboard from "./pages/Dashboard";
import type { UserProfile } from "./sim/profiles";
import { profileFromPersona, type AppParams } from "./state/profile";
import { ThreeStage } from "./three/ThreeStage";
import { Disclaimer } from "./ui/Disclaimer";

export function App({ params }: { params: AppParams }) {
  const [profile, setProfile] = useState<UserProfile>(() => profileFromPersona(params.goal));
  const [seed, setSeed] = useState(params.seed);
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
            />
          }
        />
      </ThreeStage>
    </Theme>
  );
}
