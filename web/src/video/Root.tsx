import { Composition } from "remotion";
import { VIDEO } from "./storyboard";
import { Walkthrough } from "./Walkthrough";

export function RemotionRoot() {
  return (
    <Composition
      id="Walkthrough"
      component={Walkthrough}
      width={VIDEO.width}
      height={VIDEO.height}
      fps={VIDEO.fps}
      durationInFrames={VIDEO.durationInFrames}
    />
  );
}
