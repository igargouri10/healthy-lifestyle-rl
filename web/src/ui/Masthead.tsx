import { VStack } from "@astryxdesign/core/Layout";
import { Heading, Text } from "@astryxdesign/core/Text";

export function Masthead() {
  return (
    <VStack gap={2}>
      <Text type="supporting">Reinforcement learning · safety layer · in-browser inference</Text>
      <Heading level={1}>Healthy Lifestyle RL</Heading>
      <Text type="large" color="secondary">
        A PPO agent adjusts a simulated person's calorie, sleep, activity and protein targets once a day for 60 days. A
        safety layer clips any unsafe adjustment before it reaches the simulator. Compare the agent with the
        hand-written rule-based baseline on the same random seed.
      </Text>
    </VStack>
  );
}
