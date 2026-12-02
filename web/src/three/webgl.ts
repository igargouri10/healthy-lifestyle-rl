/**
 * WebGL feature check. jsdom and some locked-down browsers have no WebGL; the
 * profile cards then show their Lucide icons instead of a 3D view.
 */
let cached: boolean | undefined;

export function hasWebGL(): boolean {
  if (cached !== undefined) return cached;
  cached = detect();
  return cached;
}

function detect(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") return false;
  // jsdom defines neither constructor; checking first avoids its
  // "getContext not implemented" console error.
  if (typeof WebGL2RenderingContext === "undefined" && typeof WebGLRenderingContext === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = (canvas.getContext("webgl2") ?? canvas.getContext("webgl")) as WebGLRenderingContext | null;
    if (!gl) return false;
    // Free the probe context so it does not count against the browser's limit.
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}
