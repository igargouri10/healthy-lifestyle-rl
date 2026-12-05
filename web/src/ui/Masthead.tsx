import { VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";

export function Masthead() {
  return (
    <VStack gap={2}>
      <Text type="supporting">Reinforcement learning · safety layer · in-browser inference</Text>
      <Heading level={1}>Healthy Lifestyle RL</Heading>
    </VStack>
  );
}
