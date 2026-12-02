// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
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
