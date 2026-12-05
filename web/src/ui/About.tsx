import { VStack } from "@astryxdesign/core/Layout";
import { Link } from "@astryxdesign/core/Link";
import { Heading, Text } from "@astryxdesign/core/Text";

const POINTS = [
  "The environment, safety layer and reward function are TypeScript ports of the Python package. A parity test replays Python rollouts and checks every observation and reward match.",
  "The policy is the repo's PPO actor network, exported to ONNX and run with onnxruntime-web. Nothing leaves your browser.",
  "The agent was trained on jittered copies of the general-wellness persona only. Other goals and custom profiles are out-of-distribution, which is part of what the demo shows.",
  "Honest result: across 20 evaluation episodes per persona, PPO averages 203.6 reward versus 207.1 for the rule-based baseline (DQN 197.0, random 178.0). The simple heuristic is hard to beat on this reward.",
];

export function About() {
  return (
    <VStack gap={3}>
      <Heading level={2}>How it works</Heading>
      <VStack gap={2} as="ul">
        {POINTS.map((p) => (
          <VStack key={p} as="li">
            <Text>{p}</Text>
          </VStack>
        ))}
      </VStack>
      <Text>
        <Link href="https://github.com/igargouri10/healthy-lifestyle-rl" isExternalLink>
          Source, report and evaluation on GitHub
        </Link>
      </Text>
    </VStack>
  );
}
