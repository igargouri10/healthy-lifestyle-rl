import { useEffect, useMemo } from "react";
import { ExtrudeGeometry, Shape } from "three";
import type { ObjectColors } from "../colors";

function useShieldGeometry(): ExtrudeGeometry {
  const geometry = useMemo(() => {
    const s = new Shape();
    s.moveTo(0, 0.8);
    s.quadraticCurveTo(0.35, 0.8, 0.6, 0.62);
    s.lineTo(0.6, 0.05);
    s.quadraticCurveTo(0.55, -0.5, 0, -0.8);
    s.quadraticCurveTo(-0.55, -0.5, -0.6, 0.05);
    s.lineTo(-0.6, 0.62);
    s.quadraticCurveTo(-0.35, 0.8, 0, 0.8);
    const g = new ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3 });
    g.center();
    return g;
  }, []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

/**
 * The safety layer as a shield. `up` (0 to 1) raises it from lying flat to
 * standing upright in front of the viewer, as when it blocks an unsafe action.
 */
export function Shield({ up = 1, colors }: { up?: number; colors: ObjectColors }) {
  const u = Math.min(1, Math.max(0, up));
  const geometry = useShieldGeometry();
  return (
    <group position={[0, -0.6 + 0.6 * u, 0]} rotation={[(-Math.PI / 2) * (1 - u), -0.3, 0]}>
      <mesh geometry={geometry}>
        <meshStandardMaterial color={colors.blue} roughness={0.4} metalness={0.2} />
      </mesh>
      {/* boss */}
      <mesh position={[0, 0.05, 0.12]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.16, 0.16, 0.06, 32]} />
        <meshStandardMaterial color={colors.surface} roughness={0.3} metalness={0.4} />
      </mesh>
    </group>
  );
}
