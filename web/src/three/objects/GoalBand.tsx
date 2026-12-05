import { RoundedBox } from "@react-three/drei";
import { TRACK_HALF } from "../poses";
import type { ObjectColors } from "../colors";

const TRACK_H = 0.12;
const TRACK_D = 0.2;
const BAND_H = 0.18;
const TICK_H = 0.36;
const CONE_R = 0.15;
const CONE_H = 0.3;
/** Outline around each marker: a larger ink cone just behind it. */
const OUTLINE = 0.04;
/** Tip of the first marker, just under the track. */
const TIP_Y = -BAND_H / 2 - 0.02;
/** The rule-based marker sits one marker lower, so equal positions never hide a marker. */
const ROW = CONE_H + 0.04;
/** Lifts the whole object so it is centred in the view (ticks on top, two marker rows below). */
const CENTRE_Y = 0.24;

export interface GoalBandMarkers {
  /** PPO's average weekly weight change, as a track position (see `trackX`). */
  ppo: number;
  /** The rule-based baseline's, as a track position. */
  rule: number;
}

/** An upward cone under the track with its tip at `tipY`, outlined in ink. */
function Marker({ x, tipY, color, ink }: { x: number; tipY: number; color: string; ink: string }) {
  return (
    <group position={[x, tipY - CONE_H / 2, TRACK_D / 2 + 0.06]}>
      <mesh position={[0, OUTLINE / 2, -0.03]}>
        <coneGeometry args={[CONE_R + OUTLINE, CONE_H + OUTLINE * 2, 24]} />
        <meshBasicMaterial color={ink} toneMapped={false} />
      </mesh>
      <mesh>
        <coneGeometry args={[CONE_R, CONE_H, 24]} />
        <meshBasicMaterial color={color} toneMapped={false} />
      </mesh>
    </group>
  );
}

/**
 * Weekly weight-change track, seen almost front-on: -0.5 kg/week at the left
 * end, +0.5 at the right, a tick at 0. The goal's band (`lo` to `hi`, track
 * units from `bandExtent`) is lit in the success colour. After a run, a PPO
 * marker and, one row lower, a rule-based marker point up at where each
 * policy ended up. The page draws the scale labels as HTML under the view.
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
    <group position={[0, CENTRE_Y, 0]} rotation={[0.12, 0, 0]}>
      {/* track */}
      <RoundedBox args={[TRACK_HALF * 2, TRACK_H, TRACK_D]} radius={0.04} smoothness={3}>
        <meshStandardMaterial color={colors.muted} roughness={0.7} />
      </RoundedBox>
      {/* end ticks at -0.5 and +0.5 kg/week */}
      {[-TRACK_HALF, TRACK_HALF].map((x) => (
        <mesh key={x} position={[x, 0, 0.02]}>
          <boxGeometry args={[0.04, TICK_H, TRACK_D + 0.02]} />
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
          <Marker x={markers.ppo} tipY={TIP_Y} color={colors.blue} ink={colors.ink} />
          <Marker x={markers.rule} tipY={TIP_Y - ROW} color={colors.orange} ink={colors.ink} />
        </>
      ) : null}
    </group>
  );
}
