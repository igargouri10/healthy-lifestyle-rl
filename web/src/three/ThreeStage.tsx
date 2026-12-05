/**
 * Decides whether the page shows 3D views, and mounts the shared canvas.
 * Nothing here imports three.js: the canvas and the views load lazily after
 * first paint, and only when WebGL exists. Losing the GL context switches the
 * page back to the Lucide icon fallback for the rest of the visit.
 */
import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { hasWebGL } from "./webgl";

const SharedCanvas = lazy(() => import("./SharedCanvas"));

const ThreeEnabled = createContext(false);

/** True once the shared canvas is mounting and WebGL is usable. */
export function useThreeEnabled(): boolean {
  return useContext(ThreeEnabled);
}

export function ThreeStage({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    // Wait one frame so the title, disclaimer and controls paint first.
    const id = requestAnimationFrame(() => setEnabled(hasWebGL()));
    return () => cancelAnimationFrame(id);
  }, []);

  const onContextLost = useCallback(() => setEnabled(false), []);

  return (
    <ThreeEnabled.Provider value={enabled}>
      {children}
      {enabled ? (
        <Suspense fallback={null}>
          <SharedCanvas onContextLost={onContextLost} />
        </Suspense>
      ) : null}
    </ThreeEnabled.Provider>
  );
}
