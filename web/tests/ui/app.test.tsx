// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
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
