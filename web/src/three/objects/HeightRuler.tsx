import { personHeight } from "../poses";
import type { ObjectColors } from "../colors";
import { Person } from "./Person";

const RULER_M = 2.0;
const TICKS = Array.from({ length: 21 }, (_, i) => i / 10);

/**
 * Person beside a 2 m ruler, 1 scene unit = 1 m. Height in cm grows the person
 * from 1.5 to 2.0 units against the ruler ticks.
 */
export function HeightRuler({ value, colors }: { value: number | string | boolean; t?: number; colors: ObjectColors }) {
  const h = personHeight(Number(value));
  return (
    <group rotation={[0.14, -0.24, 0]} scale={0.95} position={[0, -RULER_M / 2 + 0.02, 0]}>
      <mesh position={[-0.35, RULER_M / 2, 0]}>
        <boxGeometry args={[0.2, RULER_M, 0.06]} />
        <meshStandardMaterial color={colors.yellow} roughness={0.5} />
      </mesh>
      {TICKS.map((y) => {
        const major = Math.round(y * 10) % 5 === 0;
        return (
          <mesh key={y} position={[-0.35 + (major ? 0.04 : 0.06), y, 0.032]}>
            <boxGeometry args={[major ? 0.12 : 0.08, 0.012, 0.004]} />
            <meshBasicMaterial color={colors.ink} />
          </mesh>
        );
      })}
      <group position={[0.15, 0, 0]}>
        <Person height={h} colors={colors} />
      </group>
    </group>
  );
}
