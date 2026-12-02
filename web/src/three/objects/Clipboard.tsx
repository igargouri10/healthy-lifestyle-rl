import type { ObjectColors } from "../colors";

const ROWS = [0.35, 0, -0.35];

/**
 * The rule-based policy as a clipboard with a three-item checklist. `checked`
 * (0 to 3) is how many rows carry a tick, top first.
 */
export function Clipboard({ checked = 0, colors }: { checked?: number; colors: ObjectColors }) {
  const n = Math.max(0, Math.min(ROWS.length, Math.round(checked)));
  return (
    <group rotation={[-0.2, -0.35, 0]}>
      <mesh>
        <boxGeometry args={[1.2, 1.6, 0.06]} />
        <meshStandardMaterial color={colors.brown} roughness={0.7} />
      </mesh>
      <mesh position={[0, -0.06, 0.035]}>
        <planeGeometry args={[1.0, 1.32]} />
        <meshStandardMaterial color={colors.surface} roughness={0.9} />
      </mesh>
      {/* clip */}
      <mesh position={[0, 0.76, 0.06]}>
        <boxGeometry args={[0.46, 0.16, 0.08]} />
        <meshStandardMaterial color={colors.ink} roughness={0.3} metalness={0.5} />
      </mesh>
      {ROWS.map((y, i) => (
        <group key={y} position={[0, y - 0.06, 0.04]}>
          {/* box outline */}
          <mesh position={[-0.3, 0, 0]}>
            <planeGeometry args={[0.18, 0.18]} />
            <meshBasicMaterial color={colors.ink} />
          </mesh>
          <mesh position={[-0.3, 0, 0.001]}>
            <planeGeometry args={[0.14, 0.14]} />
            <meshBasicMaterial color={colors.surface} />
          </mesh>
          {/* text line */}
          <mesh position={[0.12, 0, 0]}>
            <planeGeometry args={[0.48, 0.05]} />
            <meshBasicMaterial color={colors.line} />
          </mesh>
          {i < n ? (
            <group position={[-0.3, 0, 0.01]}>
              <mesh position={[-0.04, -0.02, 0]} rotation={[0, 0, Math.PI / 4]}>
                <planeGeometry args={[0.1, 0.035]} />
                <meshBasicMaterial color={colors.green} />
              </mesh>
              <mesh position={[0.04, 0.03, 0]} rotation={[0, 0, -Math.PI / 3.5]}>
                <planeGeometry args={[0.2, 0.035]} />
                <meshBasicMaterial color={colors.green} />
              </mesh>
            </group>
          ) : null}
        </group>
      ))}
    </group>
  );
}
