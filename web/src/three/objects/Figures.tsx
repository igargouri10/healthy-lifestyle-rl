import { figureTurn } from "../poses";
import type { ObjectColors } from "../colors";

/**
 * Two figures for the Sex control. `value` is the female weight in [0, 1]
 * (1 = Female selected, 0 = Male selected), springed page-side. The selected
 * figure faces front, grows and is opaque; the other turns away and fades.
 */
export function Figures({ value, colors }: { value: number | string | boolean; t?: number; colors: ObjectColors }) {
  const f = Math.min(1, Math.max(0, Number(value)));
  const fem = figureTurn(true, f);
  const male = figureTurn(true, 1 - f);
  const fOpacity = 0.35 + 0.65 * f;
  const mOpacity = 0.35 + 0.65 * (1 - f);
  return (
    <group position={[0, -0.85, 0]}>
      <group position={[-0.45, 0, 0]} rotation={[0, fem.rotY, 0]} scale={fem.scale}>
        <mesh position={[0, 1.42, 0]}>
          <sphereGeometry args={[0.17, 24, 16]} />
          <meshStandardMaterial color={colors.blue} roughness={0.6} transparent opacity={fOpacity} />
        </mesh>
        {/* dress */}
        <mesh position={[0, 0.92, 0]}>
          <cylinderGeometry args={[0.13, 0.34, 0.72, 24]} />
          <meshStandardMaterial color={colors.blue} roughness={0.6} transparent opacity={fOpacity} />
        </mesh>
        <mesh position={[-0.09, 0.3, 0]}>
          <capsuleGeometry args={[0.055, 0.5, 4, 12]} />
          <meshStandardMaterial color={colors.blue} roughness={0.6} transparent opacity={fOpacity} />
        </mesh>
        <mesh position={[0.09, 0.3, 0]}>
          <capsuleGeometry args={[0.055, 0.5, 4, 12]} />
          <meshStandardMaterial color={colors.blue} roughness={0.6} transparent opacity={fOpacity} />
        </mesh>
      </group>
      <group position={[0.45, 0, 0]} rotation={[0, -male.rotY, 0]} scale={male.scale}>
        <mesh position={[0, 1.42, 0]}>
          <sphereGeometry args={[0.17, 24, 16]} />
          <meshStandardMaterial color={colors.blue} roughness={0.6} transparent opacity={mOpacity} />
        </mesh>
        {/* torso */}
        <mesh position={[0, 0.9, 0]}>
          <boxGeometry args={[0.52, 0.7, 0.26]} />
          <meshStandardMaterial color={colors.blue} roughness={0.6} transparent opacity={mOpacity} />
        </mesh>
        <mesh position={[-0.12, 0.3, 0]}>
          <capsuleGeometry args={[0.075, 0.5, 4, 12]} />
          <meshStandardMaterial color={colors.blue} roughness={0.6} transparent opacity={mOpacity} />
        </mesh>
        <mesh position={[0.12, 0.3, 0]}>
          <capsuleGeometry args={[0.075, 0.5, 4, 12]} />
          <meshStandardMaterial color={colors.blue} roughness={0.6} transparent opacity={mOpacity} />
        </mesh>
      </group>
    </group>
  );
}
