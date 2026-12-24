/** One shape that turns from a play triangle into two pause bars. The outline changes in motion.css. */
export function PlayPauseIcon({ isPlaying }: { isPlaying: boolean }) {
  return (
    <svg data-play-pause={isPlaying ? "pause" : "play"} width="1em" height="1em" viewBox="0 0 24 24" aria-hidden="true">
      <rect width={24} height={24} fill="currentColor" />
    </svg>
  );
}
