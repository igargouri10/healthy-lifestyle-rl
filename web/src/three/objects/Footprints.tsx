import { stepPace } from "../poses";
import type { ObjectColors } from "../colors";

const FLOOR_W = 2.4;
const FLOOR_D = 1.8;
const FEET = [0, 1, 2, 3] as const;
const GRID = Array.from({ length: 9 }, (_, i) => -1 + i * 0.25);

/**
 * Footprints walking up a tiled floor. `value` is daily steps; `t` is a clock
 * in seconds from the page. One full stride cycle takes `stepPace(steps)`
 * seconds (3.6 s at 2,000 steps to 0.8 s at 14,000). With t = 0 (reduced
 * motion) the four prints rest at staggered spots.
 */
export function Footprints({ value, t = 0, colors }: { value: number | string | boolean; t?: number; colors: ObjectColors }) {
  const pace = stepPace(Number(value));
  return (
    <group rotation={[-1.08, 0, 0]} position={[0, 0.05, 0]}>
      <mesh>
        <planeGeometry args={[FLOOR_W, FLOOR_D]} />
        <meshStandardMaterial color={colors.muted} roughness={0.9} />
      </mesh>
      {GRID.map((g) => (
        <mesh key={`v${g}`} position={[g * (FLOOR_W / 2), 0, 0.002]}>
          <planeGeometry args={[0.01, FLOOR_D]} />
          <meshBasicMaterial color={colors.line} />
        </mesh>
      ))}
      {GRID.map((g) => (
        <mesh key={`h${g}`} position={[0, g * (FLOOR_D / 2), 0.002]}>
          <planeGeometry args={[FLOOR_W, 0.01]} />
          <meshBasicMaterial color={colors.line} />
        </mesh>
      ))}
      {FEET.map((i) => {
        const u = (((t / pace + i * 0.25) % 1) + 1) % 1;
        const opacity = u < 0.15 ? u / 0.15 : u > 0.85 ? (1 - u) / 0.15 : 1;
        const y = -FLOOR_D / 2 + 0.15 + u * (FLOOR_D - 0.3);
        const x = i % 2 === 0 ? -0.14 : 0.14;
        return (
          <group key={i} position={[x, y, 0.01]}>
            {/* sole */}
            <mesh scale={[0.6, 1, 1]}>
              <circleGeometry args={[0.13, 24]} />
              <meshBasicMaterial color={colors.blue} transparent opacity={opacity} />
            </mesh>
            {/* heel */}
            <mesh position={[0, -0.17, 0]} scale={[0.7, 0.8, 1]}>
              <circleGeometry args={[0.08, 20]} />
              <meshBasicMaterial color={colors.blue} transparent opacity={opacity} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}
