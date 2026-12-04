/**
 * One WebGL canvas for the whole page. Every 3D card draws into it through a
 * drei <View>, which scissors the canvas to that card's box, so the page holds
 * a single GL context however many objects it shows.
 *
 * Loaded with React.lazy (via ThreeStage) so three.js stays out of the entry
 * chunk.
 *
 * It draws on demand: a frame is drawn only when a view's object changes
 * (useRedraw in AttributeViews, driven by the springs, tweens and the steps
 * clock while they move) or the page scrolls or resizes. Idle views cost nothing.
 */
import { View } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { useRedrawOnLayout } from "./redraw";

function RedrawOnLayout() {
  useRedrawOnLayout();
  return null;
}

export default function SharedCanvas({ onContextLost }: { onContextLost: () => void }) {
  return (
    <Canvas
      // Fixed over the viewport, under the pinned disclaimer (z-index 10), and
      // transparent to pointers so the controls beneath stay usable. It sits
      // above the page content because the cards' opaque backgrounds would
      // hide a canvas placed behind them; it only paints inside card views.
      style={{ position: "fixed", inset: 0, pointerEvents: "none", zIndex: 1 }}
      frameloop="demand"
      gl={{ alpha: true, antialias: true }}
      dpr={[1, 2]}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener(
          "webglcontextlost",
          (event) => {
            event.preventDefault();
            onContextLost();
          },
          { once: true },
        );
      }}
    >
      <View.Port />
      <RedrawOnLayout />
    </Canvas>
  );
}
