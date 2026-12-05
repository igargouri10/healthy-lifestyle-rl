import { RoundedBox } from "@react-three/drei";
import { needleAngle } from "../poses";
import type { ObjectColors } from "../colors";

const DIAL_Z = -0.22;
const DIAL_R = 0.5;
const TOP = 0.13; // top face of the platform
const TICKS = Array.from({ length: 11 }, (_, i) => ((-110 + i * 22) * Math.PI) / 180);

/**
 * Bathroom scale: a tilted white platform with a dark dial on its top face,
 * tipped toward the viewer so the dial reads from the card camera. The red
 * needle swings from -110 degrees at 45 kg to +110 degrees at 130 kg.
 */
export function Scale({ value, colors }: { value: number | string | boolean; t?: number; colors: ObjectColors }) {
  const angle = needleAngle(Number(value));
  return (
    // ~63 degrees of tilt: the top face (and dial) faces the camera, the front
    // edge still shows the platform's thickness.
    <group rotation={[1.1, 0, 0]} position={[0, 0.1, 0]} scale={0.95}>
      {/* base; bevel radii stay under half the height so the box keeps a flat top */}
      <RoundedBox args={[1.7, 0.2, 1.7]} radius={0.08} smoothness={4} position={[0, -0.04, 0]}>
        <meshStandardMaterial color={colors.line} roughness={0.7} />
      </RoundedBox>
      <RoundedBox args={[1.62, 0.14, 1.62]} radius={0.06} smoothness={4} position={[0, 0.06, 0]}>
        <meshStandardMaterial color={colors.surface} roughness={0.4} />
      </RoundedBox>
      {/* dial face, raised clear of the platform top */}
      <mesh position={[0, TOP + 0.02, DIAL_Z]}>
        <cylinderGeometry args={[DIAL_R, DIAL_R, 0.04, 48]} />
        <meshStandardMaterial color={colors.dark} roughness={0.3} />
      </mesh>
      {/* dial ticks, -110 to +110 degrees; 0 points away from the viewer */}
      {TICKS.map((a) => (
        <group key={a} position={[0, TOP + 0.045, DIAL_Z]} rotation={[0, -a, 0]}>
          <mesh position={[0, 0, -(DIAL_R - 0.08)]}>
            <boxGeometry args={[0.025, 0.006, 0.1]} />
            <meshBasicMaterial color={colors.onDark} toneMapped={false} />
          </mesh>
        </group>
      ))}
      {/* needle, pivoting about the dial centre */}
      <group position={[0, TOP + 0.055, DIAL_Z]} rotation={[0, -angle, 0]}>
        <mesh position={[0, 0, -0.19]}>
          <boxGeometry args={[0.05, 0.02, 0.38]} />
          <meshBasicMaterial color={colors.red} toneMapped={false} />
        </mesh>
        <mesh>
          <cylinderGeometry args={[0.055, 0.055, 0.03, 20]} />
          <meshBasicMaterial color={colors.red} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}
