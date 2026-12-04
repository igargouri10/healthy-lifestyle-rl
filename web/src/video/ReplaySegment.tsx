/**
 * Replay scenes (14-26 s PPO, 26-32 s rule-based): the page's ReplayScene
 * (layout "full", 1280 x 720 composition units) scaled into the frame under a
 * header with the same PPO / Rule-based switch the page shows above its
 * player. Days 1 to VIDEO_DAYS; PPO slows on its safety-clip day.
 *
 * The rule-based scene opens on PPO's last shown frame, flips the switch, then
 * replays the same days for the rule-based policy.
 */
import { Heading } from "@astryxdesign/core/Heading";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { AbsoluteFill, Freeze, interpolate, Sequence, useCurrentFrame } from "remotion";
import { COMPOSITION_HEIGHT, COMPOSITION_WIDTH, POLICY_LABEL, ReplayScene, type ReplaySceneProps } from "../replay/ReplayScene";
import type { Policy } from "../replay/state";
import type { TimelineOptions } from "../replay/timeline";
import { RULE_FLIP_FRAMES, RULE_TIMING, sceneFrames, VIDEO, VIDEO_TIMING } from "./storyboard";

/** The replay frame fills the video width less a margin; the header takes the band above it. */
const REPLAY_SCALE = 1.35;
const REPLAY_W = COMPOSITION_WIDTH * REPLAY_SCALE;
const REPLAY_H = COMPOSITION_HEIGHT * REPLAY_SCALE;
const SIDE = (VIDEO.width - REPLAY_W) / 2;
const HEADER_H = VIDEO.height - REPLAY_H;
/** The header is page UI, drawn at this scale. */
const HEADER_SCALE = 1.75;

const noop = () => {};

function Header({ policy, seed }: { policy: Policy; seed: number }) {
  return (
    <VStack
      width={REPLAY_W / HEADER_SCALE}
      height={HEADER_H / HEADER_SCALE}
      vAlign="center"
      style={{ position: "absolute", left: SIDE, top: 0, transform: `scale(${HEADER_SCALE})`, transformOrigin: "top left" }}
    >
      <HStack gap={3} align="center" justify="between">
        <HStack gap={2} align="end">
          <Heading level={2}>60-day replay</Heading>
          <Text color="secondary">{`Same person, same seed ${seed}`}</Text>
        </HStack>
        {/* key: a new control per policy, so a flip never runs a CSS transition between frames. */}
        <SegmentedControl key={policy} label="Policy" value={policy} onChange={noop}>
          <SegmentedControlItem value="ppo" label={POLICY_LABEL.ppo} />
          <SegmentedControlItem value="rule" label={POLICY_LABEL.rule} />
        </SegmentedControl>
      </HStack>
    </VStack>
  );
}

function Replay({ episodes, policy, timing }: { episodes: ReplaySceneProps["episodes"]; policy: Policy; timing: TimelineOptions }) {
  return (
    <VStack
      width={COMPOSITION_WIDTH}
      height={COMPOSITION_HEIGHT}
      style={{ position: "absolute", left: SIDE, top: HEADER_H, transform: `scale(${REPLAY_SCALE})`, transformOrigin: "top left" }}
    >
      <ReplayScene episodes={episodes} policy={policy} timing={timing} layout="full" dpr={REPLAY_SCALE} />
    </VStack>
  );
}

export interface ReplaySegmentProps {
  episodes: ReplaySceneProps["episodes"];
  seed: number;
}

export function PpoReplayScene({ episodes, seed }: ReplaySegmentProps) {
  return (
    <AbsoluteFill style={{ background: "var(--color-background-body)" }}>
      <Header policy="ppo" seed={seed} />
      <Replay episodes={episodes} policy="ppo" timing={VIDEO_TIMING} />
    </AbsoluteFill>
  );
}

/** The PPO scene's last frame, which the rule-based scene opens on. */
const PPO_LAST_FRAME = sceneFrames("ppo").durationInFrames - 1;

export function RuleReplayScene({ episodes, seed }: ReplaySegmentProps) {
  const frame = useCurrentFrame();
  const flipped = frame >= RULE_FLIP_FRAMES;
  const fade = interpolate(frame, [RULE_FLIP_FRAMES, RULE_FLIP_FRAMES + 6], [0.4, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return (
    <AbsoluteFill style={{ background: "var(--color-background-body)" }}>
      <Header policy={flipped ? "rule" : "ppo"} seed={seed} />
      <Sequence durationInFrames={RULE_FLIP_FRAMES} layout="none">
        <Freeze frame={PPO_LAST_FRAME}>
          <Replay episodes={episodes} policy="ppo" timing={VIDEO_TIMING} />
        </Freeze>
      </Sequence>
      <Sequence from={RULE_FLIP_FRAMES} layout="none">
        <AbsoluteFill style={{ opacity: fade }}>
          <Replay episodes={episodes} policy="rule" timing={RULE_TIMING} />
        </AbsoluteFill>
      </Sequence>
    </AbsoluteFill>
  );
}
