/**
 * Shared frame for the page-styled scenes (title, profile, charts, end): the
 * site's own Astryx components laid out on a virtual page of
 * (1920 / scale) x (1080 / scale) and scaled up to the 1920 x 1080 frame, so
 * the video looks like the live site at a size a viewer can read. The
 * disclaimer banner sits on top, as on every view of the site.
 *
 * Sizes here are composition units (frame pixels), like ReplayScene's; they
 * never depend on the viewport. Motion comes from useCurrentFrame() only.
 */
import { Banner } from "@astryxdesign/core/Banner";
import { VStack } from "@astryxdesign/core/Layout";
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { DISCLAIMER, VIDEO } from "./storyboard";

const CLAMP = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Fade and rise in over `duration` frames from scene frame `at`. */
export function revealStyle(frame: number, at: number, duration = 14, rise = 16): CSSProperties {
  const t = interpolate(frame, [at, at + duration], [0, 1], { ...CLAMP, easing: Easing.out(Easing.cubic) });
  return { opacity: t, transform: `translateY(${(1 - t) * rise}px)` };
}

/** Wraps children in a block that fades and rises in from scene frame `at`. */
export function Reveal({ at, duration, children, style }: { at: number; duration?: number; children: ReactNode; style?: CSSProperties }) {
  const frame = useCurrentFrame();
  return <VStack style={{ ...revealStyle(frame, at, duration), ...style }}>{children}</VStack>;
}

export interface PageFrameProps {
  /** Frame pixels per virtual page pixel. */
  scale: number;
  /** Fade the scene in over its first frames. The title opens at full opacity so frame 0 shows the disclaimer. */
  fadeIn?: boolean;
  children: ReactNode;
}

export function PageFrame({ scale, fadeIn = true, children }: PageFrameProps) {
  const frame = useCurrentFrame();
  const opacity = fadeIn ? interpolate(frame, [0, 8], [0, 1], CLAMP) : 1;
  return (
    <AbsoluteFill style={{ background: "var(--color-background-body)" }}>
      <VStack
        width={VIDEO.width / scale}
        height={VIDEO.height / scale}
        style={{
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          opacity,
          fontFamily: "var(--font-family-body)",
          color: "var(--color-text-primary)",
        }}
      >
        <Banner status="warning" container="section" title={DISCLAIMER} />
        <VStack padding={6} gap={4} style={{ flex: 1, minHeight: 0 }}>
          {children}
        </VStack>
      </VStack>
    </AbsoluteFill>
  );
}
