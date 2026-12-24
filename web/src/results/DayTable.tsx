import { VStack } from "@astryxdesign/core/Layout";
import { proportional, Table, useTableSortable, useTableSortableState, type TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { useMemo, useRef } from "react";
import { ExpandingCollapsible } from "../motion/ExpandingCollapsible";
import { FlipRegion } from "../motion/FlipRegion";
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

// The floors keep each header and its sort arrow on one line; the table scrolls sideways when they do not fit.
const columns: TableColumn<Row>[] = [
  { key: "day", header: "Day", sortable: true, width: proportional(1, { minWidth: 80 }) },
  { key: "ppoAction", header: "PPO action", sortable: true, width: proportional(1, { minWidth: 130 }) },
  { key: "safety", header: "Safety layer", sortable: true, width: proportional(1, { minWidth: 130 }) },
  { key: "ppoWeight", header: "PPO weight", sortable: true, width: proportional(1, { minWidth: 120 }) },
  { key: "ppoSleep", header: "PPO sleep", sortable: true, width: proportional(1, { minWidth: 110 }) },
  { key: "ppoSteps", header: "PPO steps", sortable: true, width: proportional(1, { minWidth: 110 }) },
  { key: "ruleAction", header: "Rule-based action", sortable: true, width: proportional(1, { minWidth: 130 }) },
  { key: "ruleWeight", header: "Rule weight", sortable: true, width: proportional(1, { minWidth: 120 }) },
];

/** "8,000" sorts as the number 8000. */
const comparators = {
  ppoSteps: (a: Row, b: Row) => Number(a.ppoSteps.replace(/,/g, "")) - Number(b.ppoSteps.replace(/,/g, "")),
};

/** The body rows, by their day (the first cell). */
const dayRows = (table: HTMLElement): [string, HTMLElement][] =>
  [...table.querySelectorAll<HTMLElement>("tbody tr")].map((row) => [row.querySelector("td, th")?.textContent ?? "", row]);

export function DayTable({ ppo, rule }: { ppo: EpisodeResult; rule: EpisodeResult }) {
  const tableRef = useRef<HTMLElement>(null);
  const rows = useMemo<Row[]>(() => ppo.days.map((d, i) => {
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
  }), [ppo, rule]);
  const { sortedData, sortConfig } = useTableSortableState<Row>({ data: rows, comparators });
  const sorting = useTableSortable<Row>(sortConfig);
  return (
    <ExpandingCollapsible trigger={<Text type="large" weight="semibold">Day-by-day table</Text>}>
      <VStack ref={tableRef}>
        <FlipRegion container={tableRef} items={dayRows} watch={sortedData.map((r) => r.day).join()}>
          <Table data={sortedData} columns={columns} idKey="day" density="compact" plugins={{ sorting }} />
        </FlipRegion>
      </VStack>
    </ExpandingCollapsible>
  );
}
