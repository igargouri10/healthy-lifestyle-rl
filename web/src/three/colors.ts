/**
 * Colours for the 3D objects, read from the active Astryx theme so the
 * objects follow light and dark mode. Materials take these strings; no object
 * hardcodes a hex value.
 */
import { useTheme } from "@astryxdesign/core/theme";
import { useMemo } from "react";

export interface ObjectColors {
  /** Card-white surfaces: calendar page, die, scale plate. */
  surface: string;
  /** Floor and other quiet backgrounds. */
  muted: string;
  /** Primary ink: numbers, pips, ruler ticks, goal-band centre tick. */
  ink: string;
  /** Thin lines: floor grid, scale base. */
  line: string;
  /** Mockup accent a (figures, footprints, PPO marker). */
  blue: string;
  /** Mockup accent b (calendar binding, rule-based marker). */
  orange: string;
  /** Mockup accent c (person). */
  green: string;
  /** Success: the goal band. */
  success: string;
  /** Mockup accent d (ruler). */
  yellow: string;
  /** Scale needle (mockup's red needle). */
  red: string;
  /** Clipboard board. */
  brown: string;
  /** Night sky, top and bottom of the gradient. */
  nightTop: string;
  nightBottom: string;
  /** Moon and its glow. */
  moon: string;
  /** Horizon hill and the scale dial face. */
  dark: string;
  /** Marks drawn on dark surfaces: stars, dial ticks. */
  onDark: string;
  /** Font stack for numbers painted onto textures. */
  font: string;
}

/**
 * Token mapping (mockup "Astryx neutral" option). Where the theme has no exact
 * token the closest semantic one is used: the night sky uses the data blue
 * ramp, the moon uses data yellow 1, and the hill and dial use the inverted
 * background.
 */
export function objectColorsFrom(tokens: Record<string, string>): ObjectColors {
  return {
    surface: tokens["--color-background-surface"],
    muted: tokens["--color-background-muted"],
    ink: tokens["--color-text-primary"],
    line: tokens["--color-border-emphasized"],
    blue: tokens["--color-data-categorical-blue"],
    orange: tokens["--color-data-categorical-orange"],
    green: tokens["--color-data-categorical-green"],
    success: tokens["--color-success"],
    yellow: tokens["--color-data-yellow-3"],
    red: tokens["--color-data-categorical-red"],
    brown: tokens["--color-data-categorical-brown"],
    nightTop: tokens["--color-data-blue-5"],
    nightBottom: tokens["--color-data-blue-4"],
    moon: tokens["--color-data-yellow-1"],
    dark: tokens["--color-background-inverted"],
    onDark: tokens["--color-on-dark"],
    font: tokens["--font-family-body"],
  };
}

export function useObjectColors(): ObjectColors {
  const { tokens } = useTheme();
  return useMemo(() => objectColorsFrom(tokens), [tokens]);
}
