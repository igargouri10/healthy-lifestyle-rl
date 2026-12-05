/**
 * The 45-second walkthrough: six scenes from STORYBOARD, each a <Sequence>,
 * built from the page's own components and the video episode fixture
 * (episode.json, written by scripts/export_video_episode.py). Every frame is
 * a function of the frame number: no clocks, no randomness, no viewport reads.
 */
import { Theme } from "@astryxdesign/core/theme";
import { useLayoutEffect, type ReactNode } from "react";
import { AbsoluteFill, Sequence, useDelayRender, useRemotionEnvironment } from "remotion";
import { defaultThemeSlug, themes } from "../astryx-themes";
import "../globals.css";
import type { ReplaySceneProps } from "../replay/ReplayScene";
import type { EpisodeResult } from "../rollout";
import type { UserProfile } from "../sim/profiles";
import { EndScene, TitleScene } from "./cards";
import { ChartsScene } from "./ChartsScene";
import episode from "./episode.json";
import { ProfileScene } from "./ProfileScene";
import { PpoReplayScene, RuleReplayScene } from "./ReplaySegment";
import { sceneFrames, STORYBOARD, type SceneId } from "./storyboard";

const PROFILE = episode.profile as UserProfile;
const EPISODES: ReplaySceneProps["episodes"] = {
  ppo: episode.ppo as EpisodeResult,
  rule: episode.rule as EpisodeResult,
};
const SEED = episode.seed;

/**
 * CSS transitions and animations run on the wall clock, not the frame, so a
 * render could catch them mid-way. The video turns them off; all motion here
 * comes from useCurrentFrame().
 */
const NO_CSS_MOTION = "*,*::before,*::after{transition:none!important;animation:none!important}";

const SCENES: Record<SceneId, () => ReactNode> = {
  title: () => <TitleScene />,
  profile: () => <ProfileScene profile={PROFILE} seed={SEED} />,
  ppo: () => <PpoReplayScene episodes={EPISODES} seed={SEED} />,
  rule: () => <RuleReplayScene episodes={EPISODES} seed={SEED} />,
  charts: () => <ChartsScene ppo={EPISODES.ppo} rule={EPISODES.rule} seed={SEED} />,
  end: () => <EndScene />,
};

/** While rendering, hold the first frame until the theme's web fonts have loaded. */
function useFontsReady() {
  const { isRendering } = useRemotionEnvironment();
  const { delayRender, continueRender } = useDelayRender();
  useLayoutEffect(() => {
    if (!isRendering || typeof document === "undefined" || !document.fonts) return;
    const handle = delayRender("Waiting for fonts");
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      continueRender(handle);
    };
    document.fonts.ready.then(finish, finish);
    return finish;
  }, [isRendering, delayRender, continueRender]);
}

export function Walkthrough() {
  useFontsReady();
  return (
    <Theme theme={themes[defaultThemeSlug]}>
      <style>{NO_CSS_MOTION}</style>
      <AbsoluteFill style={{ background: "var(--color-background-body)" }}>
        {STORYBOARD.map(({ id }) => {
          const { from, durationInFrames } = sceneFrames(id);
          return (
            <Sequence key={id} name={id} from={from} durationInFrames={durationInFrames}>
              {SCENES[id]()}
            </Sequence>
          );
        })}
      </AbsoluteFill>
    </Theme>
  );
}
