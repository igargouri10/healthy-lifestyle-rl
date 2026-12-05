/**
 * Charts scene (32-40 s): the page's StatsRow and ChartGrid for the video
 * episode, with the honest result line. The charts draw in left to right
 * behind a frame-driven reveal mask and ignore the pointer.
 */
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { useLayoutEffect } from "react";
import { Easing, interpolate, useCurrentFrame, useDelayRender, useRemotionEnvironment } from "remotion";
import { ChartGrid } from "../results/ChartGrid";
import { StatsRow } from "../results/StatsRow";
import type { EpisodeResult } from "../rollout";
import { PageFrame, Reveal } from "./PageFrame";
import { HONEST_LINE } from "./storyboard";

const SCALE = 4 / 3;
/** Width of the left column (stats and the result line), virtual page pixels. */
const SIDE_W = 380;
/** Chart reveal, in scene frames. */
const DRAW_FROM = 12;
const DRAW_TO = 132;

/**
 * Each chart sizes its SVG from a ResizeObserver after mount. When rendering,
 * hold the frame for two animation frames so that measured width lands before
 * the screenshot (a render may mount the scene on any of its frames).
 */
function useHoldForLayout() {
  const { isRendering } = useRemotionEnvironment();
  const { delayRender, continueRender } = useDelayRender();
  useLayoutEffect(() => {
    if (!isRendering) return;
    const handle = delayRender("Waiting for the charts to measure their width");
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      continueRender(handle);
    };
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(finish);
    });
    return () => {
      cancelAnimationFrame(raf);
      finish();
    };
  }, [isRendering, delayRender, continueRender]);
}

export function ChartsScene({ ppo, rule, seed }: { ppo: EpisodeResult; rule: EpisodeResult; seed: number }) {
  useHoldForLayout();
  const frame = useCurrentFrame();
  const drawn = interpolate(frame, [DRAW_FROM, DRAW_TO], [0, 100], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.inOut(Easing.cubic),
  });
  return (
    <PageFrame scale={SCALE}>
      <HStack gap={6} align="start" style={{ flex: 1, minHeight: 0 }}>
        <VStack gap={4} width={SIDE_W}>
          <Reveal at={2}>
            <VStack gap={1}>
              <Heading level={2}>Same seed, two policies</Heading>
              <Text color="secondary">{`General-wellness persona, seed ${seed}, 60 simulated days.`}</Text>
            </VStack>
          </Reveal>
          <Reveal at={10}>
            <StatsRow ppo={ppo} rule={rule} />
          </Reveal>
          <Reveal at={90} duration={18}>
            <Card variant="muted">
              <Text type="large" weight="medium">
                {HONEST_LINE}
              </Text>
            </Card>
          </Reveal>
        </VStack>
        <VStack style={{ flex: 1, minWidth: 0, pointerEvents: "none", clipPath: `inset(0 ${100 - drawn}% 0 0)` }}>
          <ChartGrid ppo={ppo} rule={rule} hasHonestLine={false} />
        </VStack>
      </HStack>
    </PageFrame>
  );
}
