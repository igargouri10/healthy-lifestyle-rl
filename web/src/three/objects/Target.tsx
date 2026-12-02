import { GOAL_TYPES, type GoalType } from "../../sim/profiles";
import { arrowTarget } from "../poses";
import type { ObjectColors } from "../colors";

const R = 0.85;
const RINGS = [
  { r: R, z: 0, tone: "orange" },
  { r: R * 0.66, z: 0.06, tone: "surface" },
  { r: R * 0.33, z: 0.12, tone: "orange" },
] as const;

function asGoal(v: unknown): GoalType {
  return (GOAL_TYPES as readonly string[]).includes(String(v)) ? (v as GoalType) : "general_wellness";
}

const easeOut = (u: number) => 1 - (1 - u) ** 3;

/**
 * Layered target. Each goal has its own spot on the disc (`arrowTarget`).
 * `t` is the landing progress after a goal change (0 to 1, 1 = landed): the
 * arrow flies in from the viewer's side and sticks in the new spot.
 */
export function Target({ value, t = 1, colors }: { value: number | string | boolean; t?: number; colors: ObjectColors }) {
  const [x, y] = arrowTarget(asGoal(value));
  const lift = (1 - easeOut(Math.min(1, Math.max(0, t)))) * 1.6;
  return (
    <group rotation={[-0.38, 0.49, 0]}>
      {RINGS.map((ring) => (
        <mesh key={ring.r} position={[0, 0, ring.z]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[ring.r, ring.r, 0.08, 64]} />
          <meshStandardMaterial color={colors[ring.tone]} roughness={0.6} />
        </mesh>
      ))}
      <group position={[x * R, y * R, 0.16 + lift]}>
        {/* shaft along +z, tip buried in the target */}
        <mesh position={[0, 0, 0.35]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.7, 12]} />
          <meshStandardMaterial color={colors.ink} roughness={0.4} />
        </mesh>
        {/* fletching */}
        {[0, Math.PI / 2].map((rz) => (
          <mesh key={rz} position={[0, 0, 0.62]} rotation={[0, 0, rz]}>
            <boxGeometry args={[0.2, 0.012, 0.18]} />
            <meshStandardMaterial color={colors.blue} roughness={0.5} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
