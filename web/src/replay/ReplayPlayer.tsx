/**
 * The replay on the page: a Remotion <Player> showing ReplayScene, the
 * PPO / Rule-based switch, a play button and the 60-cell scrubber.
 *
 * Loaded with React.lazy so Remotion and three.js stay out of the entry chunk.
 *
 * - A new result (new runId) seeks to frame 0 and plays once, unless the
 *   viewer prefers reduced motion.
 * - The scrubber follows the player's frame. A seek (scrubber or policy
 *   switch) lands on the day's settled frame (settledFrame): gauges at that
 *   day's values and, on a safety-clip day, the shield raised.
 * - Switching policy keeps the current day: it seeks to the same day on the
 *   other policy's timeline (their clip holds differ, so frames differ).
 * - Under prefers-reduced-motion the scene gets reducedMotion: each day shows
 *   its end state, with no tweens, and a new result does not autoplay.
 * - If the replay's WebGL context is lost, the scene gets webgl=false and
 *   draws its 2D stage.
 * - Playback stops on day 60 (it does not jump back to day 1); Play there
 *   starts over.
 * - On phones (<= 640 px) the frame shows the stage alone and the caption and
 *   gauges render below it as page components, for the current day.
 */
import { Button } from "@astryxdesign/core/Button";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Text } from "@astryxdesign/core/Text";
import { Player, type CallbackListener, type PlayerRef } from "@remotion/player";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { PlayPauseIcon } from "../motion/PlayPauseIcon";
import { SlidePanel } from "../motion/SlidePanel";
import type { RunResult } from "../state/useRun";
import { useReducedMotion } from "../three/useSmoothed";
import { COMPOSITION_HEIGHT, COMPOSITION_WIDTH, POLICY_LABEL, ReplayScene, type ReplaySceneProps } from "./ReplayScene";
import { CaptionText, GaugeGrid, gaugeValuesOf, type GaugeSizing } from "./ScenePanels";
import { Scrubber, ScrubberLegend } from "./Scrubber";
import { replayReducer, type Policy } from "./state";
import { buildTimeline, FPS, frameToDay, PAGE_TIMING, settledFrame } from "./timeline";

/** The gauges as page components: Astryx tokens instead of composition units. */
const PAGE_GAUGES: GaugeSizing = {
  columns: 2,
  art: "var(--spacing-12)",
  label: "var(--font-size-sm)",
  value: "var(--font-size-lg)",
  gap: "var(--spacing-2)",
  cellPadding: "var(--spacing-2)",
  border: "var(--border-width) solid var(--color-border)",
  radius: "var(--radius-element)",
};

export interface ReplayPlayerProps {
  result: RunResult;
}

export default function ReplayPlayer({ result }: ReplayPlayerProps) {
  const reduced = useReducedMotion();
  const playerRef = useRef<PlayerRef>(null);
  const [state, dispatch] = useReducer(replayReducer, { policy: "ppo", day: 0 });
  const [isPlaying, setPlaying] = useState(false);
  const isPhone = useMediaQuery("(max-width: 640px)");
  const layout = isPhone ? "stage" : "full";

  const timelines = useMemo(
    () => ({
      ppo: buildTimeline(result.ppo.days, PAGE_TIMING),
      rule: buildTimeline(result.rule.days, PAGE_TIMING),
    }),
    [result],
  );
  const timeline = timelines[state.policy];
  const timelineRef = useRef(timeline);
  timelineRef.current = timeline;
  const dayRef = useRef(state.day);
  dayRef.current = state.day;

  // The scene's ThreeCanvas has its own GL context. webglcontextlost does not
  // bubble, so listen in the capture phase on the player's container.
  const [glLost, setGlLost] = useState(false);
  useEffect(() => {
    const node = playerRef.current?.getContainerNode();
    if (!node) return;
    const onLost = () => setGlLost(true);
    node.addEventListener("webglcontextlost", onLost, true);
    return () => node.removeEventListener("webglcontextlost", onLost, true);
  }, []);

  const inputProps = useMemo<ReplaySceneProps>(
    () => ({
      episodes: { ppo: result.ppo, rule: result.rule },
      policy: state.policy,
      layout,
      reducedMotion: reduced,
      webgl: !glLost,
    }),
    [result, state.policy, layout, reduced, glLost],
  );

  // Follow the player: frame -> day for the scrubber; play state for the button.
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    // Re-render the page only when the day changes, not on every frame.
    const onFrame: CallbackListener<"frameupdate"> = (e) => {
      const day = frameToDay(timelineRef.current, e.detail.frame);
      if (day !== dayRef.current) dispatch({ type: "seek", day });
    };
    const onPlay = () => setPlaying(true);
    const onStop = () => setPlaying(false);
    player.addEventListener("frameupdate", onFrame);
    player.addEventListener("play", onPlay);
    player.addEventListener("pause", onStop);
    player.addEventListener("ended", onStop);
    return () => {
      player.removeEventListener("frameupdate", onFrame);
      player.removeEventListener("play", onPlay);
      player.removeEventListener("pause", onStop);
      player.removeEventListener("ended", onStop);
    };
  }, []);

  // A new result starts over at frame 0 and plays once.
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    player.seekTo(0);
    dispatch({ type: "seek", day: 0 });
    if (!reduced) player.play();
    // Only a new run restarts; a reduced-motion change must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result.runId]);

  // Seeks requested while the composition changes length land after the
  // player has the new duration.
  const pendingSeek = useRef<number | null>(null);
  useEffect(() => {
    if (pendingSeek.current === null) return;
    playerRef.current?.seekTo(pendingSeek.current);
    pendingSeek.current = null;
  }, [state.policy]);

  const onSwitch = (value: string) => {
    const policy: Policy = value === "rule" ? "rule" : "ppo";
    if (policy === state.policy) return;
    pendingSeek.current = settledFrame(timelines[policy], PAGE_TIMING, state.day);
    dispatch({ type: "switch", policy });
  };

  const seekDay = useCallback(
    (day: number) => {
      dispatch({ type: "seek", day });
      playerRef.current?.seekTo(settledFrame(timelineRef.current, PAGE_TIMING, day));
    },
    [],
  );

  const days = result[state.policy].days;
  const today = days[state.day];

  const togglePlay = () => {
    const player = playerRef.current;
    if (!player) return;
    if (player.isPlaying()) {
      player.pause();
      return;
    }
    // Stopped on the last day: Play starts over from day 1.
    if (player.getCurrentFrame() >= timelineRef.current.durationInFrames - 1) {
      player.seekTo(0);
      dispatch({ type: "seek", day: 0 });
    }
    player.play();
  };

  const policyIndex = state.policy === "ppo" ? 0 : 1;

  return (
    <VStack gap={3}>
      <HStack gap={2} align="center" justify="between" wrap="wrap">
        <SegmentedControl label="Policy shown in the replay" value={state.policy} onChange={onSwitch}>
          <SegmentedControlItem value="ppo" label={POLICY_LABEL.ppo} />
          <SegmentedControlItem value="rule" label={POLICY_LABEL.rule} />
        </SegmentedControl>
        <ScrubberLegend />
      </HStack>
      <SlidePanel index={policyIndex}>
        <Player
          ref={playerRef}
          component={ReplayScene}
          inputProps={inputProps}
          durationInFrames={timeline.durationInFrames}
          fps={FPS}
          compositionWidth={COMPOSITION_WIDTH}
          compositionHeight={COMPOSITION_HEIGHT}
          clickToPlay={false}
          moveToBeginningWhenEnded={false}
          style={{ width: "100%", borderRadius: "var(--radius-container)", overflow: "hidden" }}
        />
      </SlidePanel>
      <HStack gap={2} align="center">
        <Button
          label={isPlaying ? "Pause replay" : "Play replay"}
          icon={<PlayPauseIcon isPlaying={isPlaying} />}
          isIconOnly
          variant="primary"
          onClick={togglePlay}
        />
        <Scrubber days={days} current={state.day} onSeek={seekDay} />
      </HStack>
      {layout === "stage" ? (
        <SlidePanel index={policyIndex}>
          <VStack gap={3}>
            <Text as="p" display="block">
              <CaptionText day={today} />
            </Text>
            <VStack gap={2} role="group" aria-label="Today's state">
              <Text type="label" weight="bold" color="secondary">
                Today's state
              </Text>
              <GaugeGrid values={gaugeValuesOf(today)} sizing={PAGE_GAUGES} />
            </VStack>
          </VStack>
        </SlidePanel>
      ) : null}
    </VStack>
  );
}
