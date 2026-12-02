// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../../src/App";

afterEach(cleanup);

describe("App shell", () => {
  it("always shows the disclaimer", () => {
    render(<App params={{ embed: false }} />);
    expect(screen.getByRole("note")).toHaveTextContent("Simulation only — not medical advice.");
  });

  it("embed hides masthead but keeps disclaimer", () => {
    render(<App params={{ embed: true }} />);
    expect(screen.queryByRole("heading", { name: "Healthy Lifestyle RL" })).toBeNull();
    expect(screen.getByRole("note")).toBeInTheDocument();
  });
});
