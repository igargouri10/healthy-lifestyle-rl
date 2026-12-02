import { LayoutContent, VStack } from "@astryxdesign/core/Layout";
import { Masthead } from "../ui/Masthead";

// Frame, gap and padding come from `astryx template dashboard`. Later tasks fill
// the placeholder regions below (profile panel, replay, results, about).
export default function Dashboard({ embed }: { embed: boolean }) {
  return (
    <LayoutContent role="main" padding={6}>
      <VStack gap={6}>
        {embed ? null : <Masthead />}
        <VStack gap={6} data-region="profile" />
        <VStack gap={6} data-region="replay" />
        <VStack gap={6} data-region="results" />
        <VStack gap={6} data-region="about" />
      </VStack>
    </LayoutContent>
  );
}
