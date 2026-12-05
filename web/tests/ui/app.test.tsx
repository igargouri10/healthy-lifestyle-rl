// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/App";
import type { AppParams } from "../../src/state/profile";

afterEach(cleanup);

const base: AppParams = { goal: "general_wellness", seed: 0, autorun: false, embed: false };

describe("App shell", () => {
  it("always shows the disclaimer", () => {
    render(<App params={base} />);
    expect(screen.getByRole("note")).toHaveTextContent("Simulation only — not medical advice.");
  });

  it("embed hides masthead but keeps disclaimer", () => {
    render(<App params={{ ...base, embed: true }} />);
    expect(screen.queryByRole("heading", { name: "Healthy Lifestyle RL" })).toBeNull();
    expect(screen.getByRole("note")).toBeInTheDocument();
  });
});

describe("Disclaimer banner", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reads as a warning and shows the long sentence on wide screens", () => {
    render(<App params={base} />);
    const note = screen.getByRole("note");
    expect(note.querySelector('.astryx-banner[data-status="warning"]')).not.toBeNull();
    expect(note).toHaveTextContent("Nothing here is a recommendation for a real person.");
  });

  it("shows only the bold line at 640 px and below", () => {
    vi.stubGlobal(
      "matchMedia",
      (query: string) =>
        ({
          matches: query.includes("max-width: 640px"),
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
          addListener: () => {},
          removeListener: () => {},
          onchange: null,
          dispatchEvent: () => false,
        }) as unknown as MediaQueryList,
    );
    render(<App params={base} />);
    const note = screen.getByRole("note");
    expect(note).toHaveTextContent("Simulation only — not medical advice.");
    expect(note).not.toHaveTextContent("Nothing here is a recommendation");
  });
});

describe("Introduction", () => {
  const LEAD =
    "A computer agent learns to plan small daily changes to diet, sleep and activity for a simulated person — and a safety layer stops any risky change.";
  const STEPS = [
    ["Describe a person", "Set age, height, weight, habits and a goal below."],
    ["Press Run", "The agent plans 60 simulated days in your browser."],
    ["Watch and compare", "Replay the 60 days and compare the agent with simple hand-written rules."],
  ] as const;

  it.each([false, true])("shows the lead sentence and the three numbered steps (embed: %s)", (embed) => {
    render(<App params={{ ...base, embed }} />);
    const intro = screen.getByRole("region", { name: "Introduction" });
    expect(within(intro).getByText(LEAD)).toBeInTheDocument();
    const list = within(intro).getByRole("list", { name: "How to use this demo" });
    const steps = within(list).getAllByRole("listitem");
    expect(steps).toHaveLength(3);
    STEPS.forEach(([title, body], i) => {
      expect(steps[i]).toHaveTextContent(`${i + 1}`);
      expect(within(steps[i]).getByText(title)).toBeInTheDocument();
      expect(within(steps[i]).getByText(body)).toBeInTheDocument();
      expect(steps[i].querySelector("svg.lucide")).not.toBeNull();
    });
  });

  it("is the only lede: the masthead keeps its eyebrow and title but not the old paragraph", () => {
    render(<App params={base} />);
    expect(screen.getByRole("heading", { name: "Healthy Lifestyle RL" })).toBeInTheDocument();
    expect(screen.getByText("Reinforcement learning · safety layer · in-browser inference")).toBeInTheDocument();
    expect(screen.queryByText(/A PPO agent adjusts/)).toBeNull();
  });

  it("sits above the profile controls", () => {
    render(<App params={base} />);
    const intro = screen.getByRole("region", { name: "Introduction" });
    const age = screen.getByRole("group", { name: "Age" });
    expect(intro.compareDocumentPosition(age) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("'What am I looking at?' is collapsed by default and opens to six one-line definitions", () => {
    render(<App params={base} />);
    const trigger = screen.getByRole("button", { name: "What am I looking at?" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    for (const [term, text] of [
      ["Agent (PPO)", "a neural network trained by trial and error in the simulator."],
      ["Safety layer", "rules that block unsafe changes, e.g. calories below a floor or too big a jump in steps."],
      ["Rule-based baseline", "a few if-then rules written by hand, used for comparison."],
      ["Adherence", "how closely the simulated person sticks to the plan (0–1)."],
      ["Recovery", "how rested they are (0–1), driven by sleep and activity."],
      ["Reward", "the score the agent tries to maximise."],
    ]) {
      expect(screen.getByText(`${term}:`)).toBeInTheDocument();
      expect(screen.getByText(text)).toBeInTheDocument();
    }
  });
});
