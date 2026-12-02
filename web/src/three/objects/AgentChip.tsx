import { RoundedBox } from "@react-three/drei";
import type { ObjectColors } from "../colors";

const PINS = [-0.36, -0.12, 0.12, 0.36];

/**
 * The PPO agent as a processor chip. `pulse` (0 to 1) lights the core and
 * swells the chip slightly, for the moment the agent acts.
 */
export function AgentChip({ pulse = 0, colors }: { pulse?: number; colors: ObjectColors }) {
  const p = Math.min(1, Math.max(0, pulse));
  return (
    <group rotation={[0.6, -0.5, 0]} scale={1 + 0.06 * p}>
      <RoundedBox args={[1.2, 0.18, 1.2]} radius={0.06} smoothness={4}>
        <meshStandardMaterial color={colors.dark} roughness={0.4} />
      </RoundedBox>
      {/* core */}
      <mesh position={[0, 0.1, 0]}>
        <boxGeometry args={[0.55, 0.03, 0.55]} />
        <meshStandardMaterial
          color={colors.blue}
          emissive={colors.blue}
          emissiveIntensity={0.2 + 1.3 * p}
          roughness={0.3}
        />
      </mesh>
      {/* pins on all four sides */}
      {PINS.flatMap((o) => [
        { pos: [o, 0, 0.68], rotY: 0 },
        { pos: [o, 0, -0.68], rotY: 0 },
        { pos: [0.68, 0, o], rotY: Math.PI / 2 },
        { pos: [-0.68, 0, o], rotY: Math.PI / 2 },
      ]).map(({ pos, rotY }) => (
        <mesh key={pos.join(",")} position={pos as [number, number, number]} rotation={[0, rotY, 0]}>
          <boxGeometry args={[0.08, 0.05, 0.18]} />
          <meshStandardMaterial color={colors.line} roughness={0.3} metalness={0.6} />
        </mesh>
      ))}
    </group>
  );
}
