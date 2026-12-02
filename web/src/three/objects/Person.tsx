import type { ObjectColors } from "../colors";

export interface PersonProps {
  /** Standing height in scene units (metres). Defaults to 1.75. */
  height?: number;
  /** Which object colour to paint the person. Defaults to green. */
  tone?: "green" | "blue" | "orange";
  colors: ObjectColors;
}

/**
 * Simple standing person, feet at the origin, built at unit height and scaled
 * uniformly to `height`. Reused by HeightRuler and by the replay.
 */
export function Person({ height = 1.75, tone = "green", colors }: PersonProps) {
  const color = colors[tone];
  return (
    <group scale={height}>
      {/* legs */}
      <mesh position={[-0.055, 0.225, 0]}>
        <capsuleGeometry args={[0.04, 0.37, 4, 12]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      <mesh position={[0.055, 0.225, 0]}>
        <capsuleGeometry args={[0.04, 0.37, 4, 12]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      {/* torso */}
      <mesh position={[0, 0.63, 0]}>
        <capsuleGeometry args={[0.1, 0.2, 6, 16]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      {/* arms */}
      <mesh position={[-0.14, 0.62, 0]} rotation={[0, 0, 0.12]}>
        <capsuleGeometry args={[0.032, 0.26, 4, 12]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      <mesh position={[0.14, 0.62, 0]} rotation={[0, 0, -0.12]}>
        <capsuleGeometry args={[0.032, 0.26, 4, 12]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      {/* head */}
      <mesh position={[0, 0.9, 0]}>
        <sphereGeometry args={[0.085, 24, 16]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
    </group>
  );
}
