import { RoundedBox } from "@react-three/drei";
import { dieFace } from "../poses";
import type { ObjectColors } from "../colors";

const H = 0.5; // half edge
const P = 0.24; // pip offset from the face centre

/** Pip layouts in face coordinates (u right, v up). */
const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-P, P], [P, -P]],
  3: [[-P, P], [0, 0], [P, -P]],
  4: [[-P, P], [P, P], [-P, -P], [P, -P]],
  5: [[-P, P], [P, P], [0, 0], [-P, -P], [P, -P]],
  6: [[-P, P], [P, P], [-P, 0], [P, 0], [-P, -P], [P, -P]],
};

/**
 * Face numbers at identity, matching `dieFace`: +Z = 1, +X = 2, -Z = 3,
 * -X = 4, -Y = 5, +Y = 6. So `dieFace(seed)` fronts face (seed % 6) + 1.
 */
function onFace(face: number, u: number, v: number): [number, number, number] {
  switch (face) {
    case 1: return [u, v, H];
    case 2: return [H, v, -u];
    case 3: return [-u, v, -H];
    case 4: return [-H, v, u];
    case 5: return [u, -H, v];
    default: return [u, H, -v];
  }
}

const PIP_POSITIONS = Object.entries(PIPS).flatMap(([face, pips]) =>
  pips.map(([u, v]) => onFace(Number(face), u, v)),
);

const easeOut = (u: number) => 1 - (1 - u) ** 3;

/**
 * A rounded die. `value` is the seed; the face (seed % 6) + 1 turns to the
 * viewer. `t` is the roll progress after a new seed (0 to 1, 1 = at rest):
 * the die tumbles whole turns that end exactly on the new face.
 */
export function Die({ value, t = 1, colors }: { value: number | string | boolean; t?: number; colors: ObjectColors }) {
  const { rotX, rotY } = dieFace(Number(value));
  const spin = 1 - easeOut(Math.min(1, Math.max(0, t)));
  return (
    <group rotation={[0.3, -0.45, 0]} scale={0.95}>
      <group rotation={[rotX + spin * 4 * Math.PI, rotY + spin * 6 * Math.PI, 0]}>
        <RoundedBox args={[2 * H, 2 * H, 2 * H]} radius={0.12} smoothness={4}>
          <meshStandardMaterial color={colors.surface} roughness={0.35} />
        </RoundedBox>
        {PIP_POSITIONS.map((p) => (
          <mesh key={p.join(",")} position={p}>
            <sphereGeometry args={[0.075, 16, 12]} />
            <meshStandardMaterial color={colors.ink} roughness={0.5} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
