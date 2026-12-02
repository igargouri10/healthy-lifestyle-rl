import { RoundedBox } from "@react-three/drei";
import { needleAngle } from "../poses";
import type { ObjectColors } from "../colors";

const DIAL_Z = -0.3;
const TICKS = Array.from({ length: 11 }, (_, i) => ((-110 + i * 22) * Math.PI) / 180);

/**
 * Bathroom scale seen from above at an angle. The needle on the dark dial
 * swings from -110 degrees at 45 kg to +110 degrees at 130 kg.
 */
export function Scale({ value, colors }: { value: number | string | boolean; t?: number; colors: ObjectColors }) {
  const angle = needleAngle(Number(value));
  return (
    <group rotation={[0.95, 0, 0]} position={[0, 0.05, 0]}>
      <RoundedBox args={[1.7, 0.16, 1.7]} radius={0.14} smoothness={4} position={[0, -0.1, 0]}>
        <meshStandardMaterial color={colors.line} roughness={0.7} />
      </RoundedBox>
      <RoundedBox args={[1.62, 0.12, 1.62]} radius={0.12} smoothness={4}>
        <meshStandardMaterial color={colors.surface} roughness={0.4} />
      </RoundedBox>
      {/* dial face */}
      <mesh position={[0, 0.075, DIAL_Z]}>
        <cylinderGeometry args={[0.42, 0.42, 0.03, 48]} />
        <meshStandardMaterial color={colors.dark} roughness={0.3} />
      </mesh>
      {/* dial ticks, -110 to +110 degrees; 0 points away from the viewer */}
      {TICKS.map((a) => (
        <group key={a} position={[0, 0.092, DIAL_Z]} rotation={[0, -a, 0]}>
          <mesh position={[0, 0, -0.34]}>
            <boxGeometry args={[0.018, 0.004, 0.08]} />
            <meshBasicMaterial color={colors.onDark} />
          </mesh>
        </group>
      ))}
      {/* needle, pivoting about the dial centre */}
      <group position={[0, 0.1, DIAL_Z]} rotation={[0, -angle, 0]}>
        <mesh position={[0, 0, -0.15]}>
          <boxGeometry args={[0.035, 0.02, 0.3]} />
          <meshBasicMaterial color={colors.orange} toneMapped={false} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[0.04, 0.04, 0.03, 16]} />
          <meshBasicMaterial color={colors.orange} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}
