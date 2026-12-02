import { calendarFlip } from "../poses";
import { ATTRIBUTE_RANGES } from "../../state/profile";
import type { ObjectColors } from "../colors";
import { useLabelTexture } from "./numberTexture";

const W = 1.1;
const PAGE_H = 0.9;

/**
 * Flip calendar. `value` is the age printed on the page. `t` is the flip
 * progress after an age change (0 to 1, 1 = at rest): the page swings about
 * its top edge to -90 degrees and back, as `calendarFlip` describes for a
 * changed age. The page-side wrapper swaps the number at the half-way point.
 */
export function Calendar({ value, t = 1, colors }: { value: number | string | boolean; t?: number; colors: ObjectColors }) {
  const label = String(Math.round(Number(value)));
  const tex = useLabelTexture(label, colors.ink, colors.surface, colors.font);
  // Any two different ages mark "changed"; t alone drives the swing.
  const flip = t >= 1 ? 0 : calendarFlip(ATTRIBUTE_RANGES.age.min, ATTRIBUTE_RANGES.age.max, t);
  return (
    <group rotation={[0.24, -0.31, 0]} position={[0, -0.05, 0]}>
      {/* binding strip */}
      <mesh position={[0, PAGE_H / 2 + 0.12, 0]}>
        <boxGeometry args={[W, 0.26, 0.14]} />
        <meshStandardMaterial color={colors.orange} roughness={0.5} />
      </mesh>
      {/* rings */}
      {[-0.3, 0.3].map((x) => (
        <mesh key={x} position={[x, PAGE_H / 2 + 0.27, 0]}>
          <cylinderGeometry args={[0.035, 0.035, 0.18, 12]} />
          <meshStandardMaterial color={colors.ink} roughness={0.4} />
        </mesh>
      ))}
      {/* back pages */}
      <mesh position={[0, 0, -0.06]}>
        <boxGeometry args={[W, PAGE_H, 0.08]} />
        <meshStandardMaterial color={colors.line} roughness={0.8} />
      </mesh>
      {/* the page that flips, hinged at its top edge */}
      <group position={[0, PAGE_H / 2, 0]} rotation={[flip, 0, 0]}>
        <mesh position={[0, -PAGE_H / 2, 0]}>
          <boxGeometry args={[W, PAGE_H, 0.03]} />
          <meshStandardMaterial color={colors.surface} roughness={0.8} />
        </mesh>
        <mesh position={[0, -PAGE_H / 2, 0.017]}>
          <planeGeometry args={[W * 0.9, PAGE_H * 0.9]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}
