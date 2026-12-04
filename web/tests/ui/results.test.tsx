// @vitest-environment jsdom
import { Theme } from "@astryxdesign/core/theme";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defaultThemeSlug, themes } from "../../src/astryx-themes";
import { ChartGrid } from "../../src/results/ChartGrid";
import { DayTable } from "../../src/results/DayTable";
import { StatsRow } from "../../src/results/StatsRow";
import { summarize } from "../../src/results/stats";
import type { DayRecord, EpisodeResult } from "../../src/rollout";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { HONEST_LINE } from "../../src/copy";
import Dashboard from "../../src/pages/Dashboard";
import { profileFromPersona } from "../../src/state/profile";
import { About } from "../../src/ui/About";

// The Dashboard test below does not need Remotion or three.js.
vi.mock("../../src/replay/ReplayPlayer", () => ({ default: () => null }));

afterEach(cleanup);

const themed = (node: ReactNode) => render(<Theme theme={themes[defaultThemeSlug]}>{node}</Theme>);

function rec(i: number, over: Partial<DayRecord> = {}): DayRecord {
  return {
    day: i + 1, action: 5, actionMeaning: "increase sleep target", intervention: false, unsafe: false, clipped: [],
    reward: 1, weightKg: 80 - i * 0.5, sleepH: 7.2, steps: 8000, adherence: 0.5, recovery: 0.6, calorieTarget: 2000, ...over,
  };
}
function episode(n: number, over: Partial<EpisodeResult> = {}, dayOver: (i: number) => Partial<DayRecord> = () => ({})): EpisodeResult {
  const days = Array.from({ length: n }, (_, i) => rec(i, dayOver(i)));
  return { policy: "ppo", days, totalReward: days.reduce((a, d) => a + d.reward, 0), interventions: days.filter((d) => d.intervention).length, startWeightKg: 80, ...over };
}

describe("summarize", () => {
  it("returns exact sums and means for a 3-day fixture", () => {
    const r = episode(3, { totalReward: 7.5, interventions: 1, startWeightKg: 81 }, (i) => ({
      weightKg: [80.5, 80, 79.5][i], adherence: [0.2, 0.4, 0.6][i], intervention: i === 1,
    }));
    const s = summarize(r);
    expect(s.totalReward).toBe(7.5);
    expect(s.interventions).toBe(1);
    expect(s.weightChangeKg).toBeCloseTo(-1.5, 10);
    expect(s.meanAdherence).toBeCloseTo(0.4, 10);
  });
});

describe("StatsRow", () => {
  it("shows four stats with PPO large and rule-based small", () => {
    const ppo = episode(3, { totalReward: 10, interventions: 2, startWeightKg: 80 }, (i) => ({ weightKg: 79 - i * 0.0 }));
    const rule = episode(3, { totalReward: 12.34, interventions: 0, startWeightKg: 80 }, () => ({ weightKg: 81 }));
    themed(<StatsRow ppo={ppo} rule={rule} />);
    for (const label of ["Total reward", "Safety interventions", "Weight change", "Mean adherence"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.getByText("10.0")).toBeInTheDocument();
    expect(screen.getByText("Rule-based 12.3")).toBeInTheDocument();
    expect(screen.getByText("−1.00 kg")).toBeInTheDocument();
    expect(screen.getByText("Rule-based +1.00 kg")).toBeInTheDocument();
  });
});

describe("DayTable", () => {
  it("renders 60 body rows once opened, collapsed by default", () => {
    const ppo = episode(60);
    const rule = episode(60, { policy: "rule" });
    themed(<DayTable ppo={ppo} rule={rule} />);
    const trigger = screen.getByText("Day-by-day table");
    const toggle = screen.getByRole("button", { name: /Day-by-day table/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    const table = screen.getByRole("table");
    const headers = within(table).getAllByRole("columnheader").map((h) => h.textContent);
    expect(headers).toEqual(["Day", "PPO action", "Safety layer", "PPO weight", "PPO sleep", "PPO steps", "Rule-based action", "Rule weight"]);
    const rows = within(table).getAllByRole("row").filter((r) => within(r).queryAllByRole("columnheader").length === 0);
    expect(rows).toHaveLength(60);
  });

  it("names clipped components on a safety day", () => {
    const ppo = episode(60, {}, (i) => (i === 3 ? { intervention: true, clipped: ["calorie_floor"] } : {}));
    themed(<DayTable ppo={ppo} rule={episode(60)} />);
    fireEvent.click(screen.getByText("Day-by-day table"));
    expect(screen.getByText("clipped: calorie_floor")).toBeInTheDocument();
  });
});

describe("About", () => {
  it("contains the honest result line and the GitHub link", () => {
    themed(<About />);
    expect(screen.getByText(/PPO averages 203\.6 reward versus 207\.1/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /GitHub/ })).toHaveAttribute("href", "https://github.com/igargouri10/healthy-lifestyle-rl");
  });
});

describe("ChartGrid", () => {
  const ppo = episode(60, {}, (i) => ({ intervention: i === 9, weightKg: 80 - i * 0.1 }));
  const rule = episode(60, { policy: "rule" }, (i) => ({ actionMeaning: "hold", weightKg: 80 - i * 0.05 }));

  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private cb: ResizeObserverCallback) {}
        observe() {
          this.cb([{ contentRect: { width: 300 } } as ResizeObserverEntry], this as unknown as ResizeObserver);
        }
        unobserve() {}
        disconnect() {}
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("sizes the viewBox to the measured width and shows an HTML tooltip", () => {
    themed(<ChartGrid ppo={ppo} rule={rule} />);
    const [first] = screen.getAllByRole("img", { name: /over 60 days/ });
    expect(first.getAttribute("viewBox")).toBe("0 0 300 220");
    fireEvent.keyDown(first, { key: "ArrowLeft" });
    const tip = document.querySelector("[data-tooltip]") as HTMLElement;
    expect(tip).not.toBeNull();
    expect(tip.closest("svg")).toBeNull();
    expect(tip.style.pointerEvents).toBe("none");
    expect(tip).toHaveTextContent("Day 59 · Weight");
    expect(tip).toHaveTextContent("74.20 kg PPO: increase sleep target");
    expect(tip).toHaveTextContent("77.10 kg Rule-based: hold");
  });

  it("renders four role=img charts naming the metric", () => {
    themed(<ChartGrid ppo={ppo} rule={rule} />);
    const charts = screen.getAllByRole("img", { name: /over 60 days/ });
    expect(charts).toHaveLength(4);
    for (const m of ["Weight", "Sleep", "Steps", "Adherence"]) {
      expect(charts.some((c) => c.getAttribute("aria-label")?.startsWith(m))).toBe(true);
    }
  });

  it("explains the legend and the overlap note", () => {
    themed(<ChartGrid ppo={ppo} rule={rule} />);
    expect(screen.getByText("Where only blue shows, both policies produced the same value.")).toBeInTheDocument();
    expect(screen.getByText("Safety layer clipped PPO's action")).toBeInTheDocument();
  });

  it("draws one rug mark per PPO intervention", () => {
    themed(<ChartGrid ppo={ppo} rule={rule} />);
    expect(document.querySelectorAll("[data-rug]")).toHaveLength(4);
  });

  it("arrow keys move a shared crosshair across all charts and show both policies", () => {
    themed(<ChartGrid ppo={ppo} rule={rule} />);
    const [first] = screen.getAllByRole("img", { name: /over 60 days/ });
    first.focus();
    fireEvent.keyDown(first, { key: "ArrowLeft" });
    expect(document.querySelectorAll("[data-crosshair]:not([visibility=hidden])")).toHaveLength(4);
    expect(screen.getByText("Day 59 · Weight")).toBeInTheDocument();
    expect(screen.getByText(/PPO: increase sleep target/)).toBeInTheDocument();
    expect(screen.getByText(/Rule-based: hold/)).toBeInTheDocument();
    fireEvent.keyDown(first, { key: "ArrowLeft" });
    expect(screen.getByText("Day 58 · Weight")).toBeInTheDocument();
    fireEvent.blur(first);
    expect(screen.queryByText(/Day 58 · Weight/)).toBeNull();
    expect(document.querySelectorAll("[data-crosshair]:not([visibility=hidden])")).toHaveLength(0);
  });

  it("shows the verbatim honest result line under the legend", () => {
    themed(<ChartGrid ppo={ppo} rule={rule} />);
    expect(HONEST_LINE).toBe(
      "Across 20 evaluation episodes per persona, PPO averages 203.6 reward versus 207.1 for the rule-based baseline (DQN 197.0, random 178.0).",
    );
    expect(screen.getByText(HONEST_LINE)).toBeInTheDocument();
  });

  it("?embed=1 hides How it works but the results still carry the honest line", async () => {
    themed(
      <Dashboard
        embed
        profile={profileFromPersona("general_wellness")}
        seed={0}
        onProfileChange={() => {}}
        onSeedChange={() => {}}
        run={{ status: "done", result: { runId: 1, ppo, rule } }}
        onRun={() => {}}
      />,
    );
    expect(screen.queryByRole("heading", { name: "How it works" })).toBeNull();
    expect(await screen.findByText(HONEST_LINE)).toBeInTheDocument();
  });

  it("Dashboard loads the results region lazily (no static import of src/results)", () => {
    const src = readFileSync(resolve(__dirname, "../../src/pages/Dashboard.tsx"), "utf8");
    expect(src).not.toMatch(/^import[^;]*from "\.\.\/results\//m);
    expect(src).toContain('lazy(() => import("../results/Results"))');
  });
});
