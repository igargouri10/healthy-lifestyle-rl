import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";

/** A texture with `text` painted centred in `ink` on `paper`. Procedural, no font files. */
export function useLabelTexture(text: string, ink: string, paper: string, font: string): CanvasTexture {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, 256, 256);
      ctx.fillStyle = ink;
      ctx.font = `800 150px ${font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text, 128, 140);
    }
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, [text, ink, paper, font]);
  useEffect(() => () => texture.dispose(), [texture]);
  return texture;
}
