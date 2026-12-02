import { useEffect, useMemo } from "react";
import { Color, Float32BufferAttribute, PlaneGeometry } from "three";
import { moonHeight } from "../poses";
import type { ObjectColors } from "../colors";

const SKY_W = 2.6;
const SKY_H = 1.8;
const STARS: [number, number][] = [
  [-0.95, 0.6],
  [0.85, 0.45],
  [0.45, 0.72],
  [-0.4, 0.3],
];

function useGradientPlane(top: string, bottom: string): PlaneGeometry {
  const geometry = useMemo(() => {
    const g = new PlaneGeometry(SKY_W, SKY_H, 1, 8);
    const pos = g.getAttribute("position");
    const a = new Color(top);
    const b = new Color(bottom);
    const c = new Color();
    const colors: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      c.lerpColors(b, a, (pos.getY(i) + SKY_H / 2) / SKY_H);
      colors.push(c.r, c.g, c.b);
    }
    g.setAttribute("color", new Float32BufferAttribute(colors, 3));
    return g;
  }, [top, bottom]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return geometry;
}

/**
 * Night sky with a crescent moon over a hill. The moon rises from behind the
 * hill (5.5 h of sleep) to high in the sky (9 h), per `moonHeight`.
 */
export function MoonSky({ value, colors }: { value: number | string | boolean; t?: number; colors: ObjectColors }) {
  const sky = useGradientPlane(colors.nightTop, colors.nightBottom);
  const y = -0.85 + moonHeight(Number(value)) * 1.4;
  return (
    <group rotation={[0, -0.21, 0]}>
      <mesh geometry={sky}>
        <meshBasicMaterial vertexColors toneMapped={false} />
      </mesh>
      {STARS.map(([sx, sy]) => (
        <mesh key={`${sx},${sy}`} position={[sx, sy, 0.01]}>
          <circleGeometry args={[0.025, 10]} />
          <meshBasicMaterial color={colors.onDark} toneMapped={false} />
        </mesh>
      ))}
      <group position={[0, y, 0.02]}>
        <mesh>
          <circleGeometry args={[0.42, 40]} />
          <meshBasicMaterial color={colors.moon} transparent opacity={0.18} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, 0.005]}>
          <circleGeometry args={[0.28, 40]} />
          <meshBasicMaterial color={colors.moon} toneMapped={false} />
        </mesh>
        {/* bite that turns the disc into a crescent */}
        <mesh position={[0.11, 0.06, 0.01]}>
          <circleGeometry args={[0.24, 40]} />
          <meshBasicMaterial color={colors.nightTop} toneMapped={false} />
        </mesh>
      </group>
      {/* hill in front of the moon */}
      <mesh position={[0, -SKY_H / 2 - 0.35, 0.04]} scale={[1.9, 0.6, 1]}>
        <circleGeometry args={[1, 48]} />
        <meshBasicMaterial color={colors.dark} toneMapped={false} />
      </mesh>
    </group>
  );
}
