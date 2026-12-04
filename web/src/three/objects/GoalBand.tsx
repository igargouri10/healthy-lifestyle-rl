import { RoundedBox } from "@react-three/drei";
import { TRACK_HALF } from "../poses";
import type { ObjectColors } from "../colors";

const TRACK_H = 0.12;
const TRACK_D = 0.3;
const BAND_H = 0.16;
const TICK_H = 0.42;

export interface GoalBandMarkers {
  /** PPO's average weekly weight change, as a track position (see `trackX`). */
  ppo: number;
  /** The rule-based baseline's, as a track position. */
  rule: number;
}

/** A small cone pointing at the track: from above (`side` 1) or from below (`side` -1). */
function Marker({ x, side, color }: { x: number; side: 1 | -1; color: string }) {
  return (
    <mesh position={[x, side * 0.36, TRACK_D / 2]} rotation={[0, 0, side === 1 ? Math.PI : 0]}>
      <coneGeometry args={[0.1, 0.24, 20]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </mesh>
  );
}

/**
 * Weekly weight-change track: -0.5 kg/week at the left end, +0.5 at the right,
 * a tick at 0. The goal's band (`lo` to `hi`, track units from `bandExtent`)
 * is lit in the success colour. After a run, PPO's marker points down from
 * above the track and the rule-based marker points up from below it.
 */
export function GoalBand({
  lo,
  hi,
  markers,
  colors,
}: {
  lo: number;
  hi: number;
  markers?: GoalBandMarkers;
  colors: ObjectColors;
}) {
  const width = Math.max(0.02, hi - lo);
  return (
    <group rotation={[0.35, -0.25, 0]}>
      {/* track */}
      <RoundedBox args={[TRACK_HALF * 2 + 0.12, TRACK_H, TRACK_D]} radius={0.04} smoothness={3}>
        <meshStandardMaterial color={colors.muted} roughness={0.7} />
      </RoundedBox>
      {/* end ticks at -0.5 and +0.5 kg/week */}
      {[-TRACK_HALF, TRACK_HALF].map((x) => (
        <mesh key={x} position={[x, 0, 0]}>
          <boxGeometry args={[0.03, TICK_H * 0.6, TRACK_D + 0.02]} />
          <meshStandardMaterial color={colors.line} roughness={0.6} />
        </mesh>
      ))}
      {/* goal band */}
      <mesh position={[(lo + hi) / 2, 0, 0.02]}>
        <boxGeometry args={[width, BAND_H, TRACK_D + 0.04]} />
        <meshStandardMaterial color={colors.success} roughness={0.5} />
      </mesh>
      {/* centre tick at 0 kg/week, drawn over the band */}
      <mesh position={[0, 0, 0.04]}>
        <boxGeometry args={[0.04, TICK_H, TRACK_D + 0.06]} />
        <meshStandardMaterial color={colors.ink} roughness={0.5} />
      </mesh>
      {markers ? (
        <>
          <Marker x={markers.ppo} side={1} color={colors.blue} />
          <Marker x={markers.rule} side={-1} color={colors.orange} />
        </>
      ) : null}
    </group>
  );
}
