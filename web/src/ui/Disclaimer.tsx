import { Card } from "@astryxdesign/core/Card";
import { VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";

export function Disclaimer() {
  return (
    <VStack role="note" style={{ position: "sticky", top: 0, zIndex: 10 }}>
      <Card variant="muted" padding={3}>
        <Text weight="bold">Simulation only — not medical advice.</Text>{" "}
        <Text color="secondary">
          Simulated personas and a toy transition model built for a reinforcement-learning class project. Nothing here
          is a recommendation for a real person.
        </Text>
      </Card>
    </VStack>
  );
}
