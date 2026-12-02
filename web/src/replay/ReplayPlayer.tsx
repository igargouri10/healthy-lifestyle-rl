/**
 * The replay on the page: a Remotion <Player> showing ReplayScene, the
 * PPO / Rule-based switch, a play button and the 60-cell scrubber.
 *
 * Loaded with React.lazy so Remotion and three.js stay out of the entry chunk.
 *
 * - A new result (new runId) seeks to frame 0 and plays once, unless the
 *   viewer prefers reduced motion.
 * - The scrubber follows the player's frame and seeks with dayToFrame.
 * - Switching policy keeps the current day: it seeks to the same day on the
 *   other policy's timeline (their clip holds differ, so frames differ).
 */
import { Button } from "@astryxdesign/core/Button";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Player, type CallbackListener, type PlayerRef } from "@remotion/player";
import { Pause, Play } from "lucide-react";
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { RunResult } from "../state/useRun";
import { useReducedMotion } from "../three/useSmoothed";
import { COMPOSITION_HEIGHT, COMPOSITION_WIDTH, POLICY_LABEL, ReplayScene, type ReplaySceneProps } from "./ReplayScene";
import { Scrubber, ScrubberLegend } from "./Scrubber";
import { replayReducer, type Policy } from "./state";
import { buildTimeline, dayToFrame, FPS, frameToDay, PAGE_TIMING } from "./timeline";

export interface ReplayPlayerProps {
  result: RunResult;
}

export default function ReplayPlayer({ result }: ReplayPlayerProps) {
  const reduced = useReducedMotion();
  const playerRef = useRef<PlayerRef>(null);
  const [state, dispatch] = useReducer(replayReducer, { policy: "ppo", day: 0 });
  const [isPlaying, setPlaying] = useState(false);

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

  const inputProps = useMemo<ReplaySceneProps>(
    () => ({ episodes: { ppo: result.ppo, rule: result.rule }, policy: state.policy }),
    [result, state.policy],
  );

  // Follow the player: frame -> day for the scrubber; play state for the button.
  useEffect(() => {
    const player = playerRef.current;
    if (!player) return;
    const onFrame: CallbackListener<"frameupdate"> = (e) =>
      dispatch({ type: "seek", day: frameToDay(timelineRef.current, e.detail.frame) });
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
    pendingSeek.current = dayToFrame(timelines[policy], state.day);
    dispatch({ type: "switch", policy });
  };

  const seekDay = useCallback(
    (day: number) => {
      dispatch({ type: "seek", day });
      playerRef.current?.seekTo(dayToFrame(timelineRef.current, day));
    },
    [],
  );

  const togglePlay = () => {
    const player = playerRef.current;
    if (!player) return;
    if (player.isPlaying()) {
      player.pause();
      return;
    }
    // At the end, Play starts over.
    if (player.getCurrentFrame() >= timeline.durationInFrames - 1) player.seekTo(0);
    player.play();
  };

  return (
    <VStack gap={3}>
      <HStack gap={2} align="center" justify="between" wrap="wrap">
        <SegmentedControl label="Policy shown in the replay" value={state.policy} onChange={onSwitch}>
          <SegmentedControlItem value="ppo" label={POLICY_LABEL.ppo} />
          <SegmentedControlItem value="rule" label={POLICY_LABEL.rule} />
        </SegmentedControl>
        <ScrubberLegend />
      </HStack>
      <Player
        ref={playerRef}
        component={ReplayScene}
        inputProps={inputProps}
        durationInFrames={timeline.durationInFrames}
        fps={FPS}
        compositionWidth={COMPOSITION_WIDTH}
        compositionHeight={COMPOSITION_HEIGHT}
        clickToPlay={false}
        style={{ width: "100%", borderRadius: "var(--radius-container)", overflow: "hidden" }}
      />
      <HStack gap={2} align="center">
        <Button
          label={isPlaying ? "Pause replay" : "Play replay"}
          icon={isPlaying ? <Icon icon={Pause} /> : <Icon icon={Play} />}
          isIconOnly
          variant="primary"
          onClick={togglePlay}
        />
        <Scrubber days={result[state.policy].days} current={state.day} onSeek={seekDay} />
      </HStack>
    </VStack>
  );
}
