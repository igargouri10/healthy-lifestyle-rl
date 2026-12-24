import { Badge } from "@astryxdesign/core/Badge";
import { Card } from "@astryxdesign/core/Card";
import { Grid } from "@astryxdesign/core/Grid";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import { ExpandingCollapsible } from "../motion/ExpandingCollapsible";
import { spotlight } from "../motion/pointer";
import { ChartLine, Play, UserPen, type LucideIcon } from "lucide-react";

export const INTRO_LEAD =
  "A computer agent learns to plan small daily changes to diet, sleep and activity for a simulated person — and a safety layer stops any risky change.";

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  { icon: UserPen, title: "Describe a person", body: "Set age, height, weight, habits and a goal below." },
  { icon: Play, title: "Press Run", body: "The agent plans 60 simulated days in your browser." },
  {
    icon: ChartLine,
    title: "Watch and compare",
    body: "Replay the 60 days and compare the agent with simple hand-written rules.",
  },
];

const TERMS: [string, string][] = [
  ["Agent (PPO)", "a neural network trained by trial and error in the simulator."],
  ["Safety layer", "rules that block unsafe changes, e.g. calories below a floor or too big a jump in steps."],
  ["Rule-based baseline", "a few if-then rules written by hand, used for comparison."],
  ["Adherence", "how closely the simulated person sticks to the plan (0–1)."],
  ["Recovery", "how rested they are (0–1), driven by sleep and activity."],
  ["Reward", "the score the agent tries to maximise."],
];

/**
 * What the demo is and how to use it, in plain language. Shown above the
 * profile controls, in embed too (where the masthead is hidden).
 */
export function Intro() {
  return (
    <VStack gap={3} as="section" aria-label="Introduction">
      <Text type="large">{INTRO_LEAD}</Text>
      {/* minWidth 220: one column at 375 px, three in a row on desktop. */}
      <Grid columns={{ minWidth: 220, max: 3 }} gap={3} role="list" aria-label="How to use this demo" {...spotlight}>
        {STEPS.map((step, i) => (
          <Card key={step.title} padding={3} role="listitem">
            <VStack gap={1}>
              <HStack gap={2} align="center">
                <Badge variant="info" label={String(i + 1)} />
                <Icon icon={step.icon} size="sm" color="secondary" />
                <Text weight="semibold">{step.title}</Text>
              </HStack>
              <Text color="secondary">{step.body}</Text>
            </VStack>
          </Card>
        ))}
      </Grid>
      <ExpandingCollapsible trigger={<Text weight="semibold">What am I looking at?</Text>}>
        <VStack gap={1} as="ul">
          {TERMS.map(([term, text]) => (
            <VStack key={term} as="li">
              <Text>
                <Text weight="semibold">{`${term}:`}</Text> <Text>{text}</Text>
              </Text>
            </VStack>
          ))}
        </VStack>
      </ExpandingCollapsible>
    </VStack>
  );
}
