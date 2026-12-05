import { Banner } from "@astryxdesign/core/Banner";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { VStack } from "@astryxdesign/core/Layout";
import { DISCLAIMER } from "../copy";

const LONG_TEXT =
  "Simulated personas and a toy transition model built for a reinforcement-learning class project. Nothing here is a recommendation for a real person.";

export function Disclaimer() {
  // Phones keep the sticky bar to the one bold line.
  const isNarrow = useMediaQuery("(max-width: 640px)");
  return (
    // Layout grows with the page here (no fixed-height root), so its header
    // scrolls away unless pinned. Astryx has no z-index token; 10 keeps the
    // banner above the shared 3D canvas (z-index 1).
    <VStack role="note" style={{ position: "sticky", top: 0, zIndex: 10 }}>
      <Banner
        status="warning"
        container="section"
        title={DISCLAIMER}
        description={isNarrow ? undefined : LONG_TEXT}
      />
    </VStack>
  );
}
