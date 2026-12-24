// @vitest-environment jsdom
import { Theme } from "@astryxdesign/core/theme";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultThemeSlug, themes } from "../../src/astryx-themes";
import { CountTo } from "../../src/motion/CountTo";
import { countAt, magneticPull, moveItem, nearestSlot, recordMove, slideStart, slotWhileDragging, type Move } from "../../src/motion/math";
import { ChartGrid } from "../../src/results/ChartGrid";
import { DayTable } from "../../src/results/DayTable";
import type { EpisodeResult } from "../../src/rollout";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const themed = (node: ReactNode) => render(<Theme theme={themes[defaultThemeSlug]}>{node}</Theme>);

const STEPS = [9500, 800, 12000];
const episode: EpisodeResult = {
  policy: "ppo",
  totalReward: 3,
  interventions: 0,
  startWeightKg: 80,
  days: STEPS.map((steps, i) => ({
    day: i + 1, action: 0, actionMeaning: "hold", intervention: false, unsafe: false, clipped: [],
    reward: 1, weightKg: 80, sleepH: 7, steps, adherence: 0.5, recovery: 0.6, calorieTarget: 2000,
  })),
};

describe("motion math", () => {
  it("shows neighbours, while dragging, in the slot they get after the drop", () => {
    const items = ["a", "b", "c", "d"];
    for (const [from, over] of [[0, 2], [3, 1], [2, 2]]) {
      const shown: string[] = [];
      items.forEach((item, i) => (shown[slotWhileDragging(i, from, over)] = item));
      expect(shown).toEqual(moveItem(items, from, over));
    }
    expect(moveItem(items, 0, 9)).toEqual(items);
  });
  it("finds the nearest slot in a grid", () => {
    const centres = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 0, y: 100 }, { x: 100, y: 100 }];
    expect(nearestSlot(centres, { x: 80, y: 30 })).toBe(1);
    expect(nearestSlot(centres, { x: 80, y: 70 })).toBe(3);
  });
  it("joins arrow-key steps of one item into one undo", () => {
    const step = (id: string, via: Move<string>["via"], before: string[]) => ({ id, via, before });
    const history = [step("a", "key", ["1"]), step("a", "key", ["2"]), step("a", "drag", ["3"])].reduce(recordMove<string>, []);
    expect(history.map((m) => m.before[0])).toEqual(["1", "3"]);
  });
  it("slides from the side of travel and reverses from the same point", () => {
    expect(slideStart(0, 1, 0, 32)).toBe(32);
    expect(slideStart(1, 0, 0, 32)).toBe(-32);
    expect(slideStart(1, 0, 20, 32)).toBe(-12);
  });
  it("limits the pull and lands counts exactly", () => {
    expect(magneticPull(400, 6)).toBe(6);
    expect(countAt(0, 207.1, 1)).toBe(207.1);
    expect(countAt(0, 10, 0)).toBe(0);
  });
});

describe("CountTo", () => {
  it("shows the final figure at once under reduced motion", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
    themed(<CountTo value={203.6} format={(v) => v.toFixed(1)} />);
    expect(document.querySelector("[data-count]")).toHaveTextContent("203.6");
  });
  it("gives screen readers the final figure while the visible one still counts", () => {
    themed(<CountTo value={203.6} format={(v) => v.toFixed(1)} />);
    expect(document.querySelector("[data-count]")).toHaveTextContent("0.0");
    expect(document.querySelector("[data-count]")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("203.6")).toBeInTheDocument();
  });
});

describe("chart order", () => {
  const order = () => [...document.querySelectorAll<HTMLElement>("[data-chart]")].map((c) => c.querySelector("[role=img]")!.getAttribute("aria-label")!.split(" ")[0]);
  const grip = (name: string) => screen.getByRole("button", { name: new RegExp(`^Move the ${name} chart`) });

  it("has no handles unless asked (the video)", () => {
    themed(<ChartGrid ppo={episode} rule={episode} />);
    expect(screen.queryByRole("button", { name: /^Move the/ })).toBeNull();
  });
  it("moves with the arrow keys, says so, and one undo puts it back", async () => {
    themed(<ChartGrid ppo={episode} rule={episode} isReorderable />);
    const start = order();
    fireEvent.keyDown(grip("Weight"), { key: "ArrowRight" });
    fireEvent.keyDown(grip("Weight"), { key: "ArrowRight" });
    expect(order()).toEqual([start[1], start[2], start[0], start[3]]);
    expect(screen.getByText("Weight chart, position 3 of 4")).toBeInTheDocument();
    const undo = await screen.findByRole("button", { name: "Undo", hidden: true });
    act(() => undo.click());
    expect(order()).toEqual(start);
  });
});

describe("day table sorting", () => {
  it("sorts steps as numbers and returns to day order on the third click", () => {
    themed(<DayTable ppo={episode} rule={episode} />);
    fireEvent.click(screen.getByText("Day-by-day table"));
    const days = () => within(screen.getByRole("table")).getAllByRole("row").slice(1).map((r) => r.querySelector("td, th")!.textContent);
    const sort = () => fireEvent.click(within(screen.getByRole("columnheader", { name: /PPO steps/ })).getByRole("button"));
    sort();
    expect(days()).toEqual(["2", "1", "3"]);
    sort();
    expect(days()).toEqual(["3", "1", "2"]);
    sort();
    expect(days()).toEqual(["1", "2", "3"]);
  });
});
