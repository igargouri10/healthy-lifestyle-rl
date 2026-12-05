/**
 * The title card (0-4 s) and end card (40-45 s). 2D only: no ThreeCanvas, so
 * jsdom tests render them. Both carry the disclaimer banner on every frame.
 */
import { Heading } from "@astryxdesign/core/Heading";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { ArrowRight, Cpu, GitBranch, Globe, ShieldCheck, User } from "lucide-react";
import { useCurrentFrame } from "remotion";
import { PageFrame, Reveal, revealStyle } from "./PageFrame";
import { GITHUB_URL, LIVE_URL, ONE_LINER, TITLE } from "./storyboard";

const SCALE = 2;

/** Agent, safety layer, person: the replay's cast, as on the page's icons. */
function Cast() {
  return (
    <HStack gap={3} align="center">
      <Icon icon={Cpu} size="lg" color="blue" />
      <Icon icon={ArrowRight} size="md" color="tertiary" />
      <Icon icon={ShieldCheck} size="lg" color="orange" />
      <Icon icon={ArrowRight} size="md" color="tertiary" />
      <Icon icon={User} size="lg" color="green" />
    </HStack>
  );
}

export function TitleScene() {
  const frame = useCurrentFrame();
  // The title is on screen from frame 0 (it is the thumbnail); it settles in place.
  const settle = Math.min(1, frame / 20);
  return (
    <PageFrame scale={SCALE} fadeIn={false}>
      <VStack height="100%" vAlign="center" hAlign="center" gap={4}>
        <Reveal at={4}>
          <Cast />
        </Reveal>
        <Reveal at={0} duration={10}>
          <Text type="supporting" color="secondary">
            Reinforcement learning · safety layer · in-browser inference
          </Text>
        </Reveal>
        <VStack style={{ transform: `scale(${0.96 + 0.04 * settle})` }}>
          <Heading level={1} type="display-1" justify="center">
            {TITLE}
          </Heading>
        </VStack>
        <VStack maxWidth="36rem" style={revealStyle(frame, 18, 16)}>
          <Text type="large" color="secondary" justify="center" textWrap="balance">
            {ONE_LINER}
          </Text>
        </VStack>
      </VStack>
    </PageFrame>
  );
}

function LinkRow({ icon, url, at }: { icon: typeof Globe; url: string; at: number }) {
  return (
    <Reveal at={at}>
      <HStack gap={2} align="center">
        <Icon icon={icon} size="md" color="accent" />
        <Text type="large" weight="semibold">
          {url}
        </Text>
      </HStack>
    </Reveal>
  );
}

export function EndScene() {
  return (
    <PageFrame scale={SCALE}>
      <VStack height="100%" vAlign="center" hAlign="center" gap={4}>
        <Reveal at={4}>
          <Heading level={2} type="display-2" justify="center">
            Try it in your browser
          </Heading>
        </Reveal>
        <Reveal at={10}>
          <Text color="secondary" justify="center">
            Pick a person, run 60 days, and compare PPO with the rule-based baseline. Nothing leaves the page.
          </Text>
        </Reveal>
        <VStack gap={2} hAlign="start">
          <LinkRow icon={Globe} url={LIVE_URL} at={16} />
          <LinkRow icon={GitBranch} url={GITHUB_URL} at={22} />
        </VStack>
      </VStack>
    </PageFrame>
  );
}
