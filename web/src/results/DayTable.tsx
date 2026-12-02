import { Collapsible } from "@astryxdesign/core/Collapsible";
import { Table, type TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import type { EpisodeResult } from "../rollout";

type Row = {
  day: number;
  ppoAction: string;
  safety: string;
  ppoWeight: string;
  ppoSleep: string;
  ppoSteps: string;
  ruleAction: string;
  ruleWeight: string;
};

const columns: TableColumn<Row>[] = [
  { key: "day", header: "Day" },
  { key: "ppoAction", header: "PPO action" },
  { key: "safety", header: "Safety layer" },
  { key: "ppoWeight", header: "PPO weight" },
  { key: "ppoSleep", header: "PPO sleep" },
  { key: "ppoSteps", header: "PPO steps" },
  { key: "ruleAction", header: "Rule-based action" },
  { key: "ruleWeight", header: "Rule weight" },
];

export function DayTable({ ppo, rule }: { ppo: EpisodeResult; rule: EpisodeResult }) {
  const rows: Row[] = ppo.days.map((d, i) => {
    const r = rule.days[i];
    return {
      day: d.day,
      ppoAction: d.actionMeaning,
      safety: d.intervention ? `clipped: ${d.clipped.join(", ")}` : "—",
      ppoWeight: d.weightKg.toFixed(2),
      ppoSleep: d.sleepH.toFixed(2),
      ppoSteps: d.steps.toLocaleString("en-US"),
      ruleAction: r.actionMeaning,
      ruleWeight: r.weightKg.toFixed(2),
    };
  });
  return (
    <Collapsible defaultIsOpen={false} trigger={<Text type="large" weight="semibold">Day-by-day table</Text>}>
      <Table data={rows} columns={columns} idKey="day" density="compact" />
    </Collapsible>
  );
}
