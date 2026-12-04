// @vitest-environment jsdom
import { act, cleanup } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../../src/App";
import { DISCLAIMER } from "../../src/copy";

const html = readFileSync(resolve(__dirname, "../../index.html"), "utf8");
const doc = new DOMParser().parseFromString(html, "text/html");
const shell = doc.getElementById("root")!;

let root: Root | undefined;
afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
  cleanup();
});

describe("static first-paint shell in index.html", () => {
  it("holds the title and the disclaimer inside #root before any script runs", () => {
    expect(shell.querySelector("h1")?.textContent).toBe("Healthy Lifestyle RL");
    expect(shell.querySelector('[role="note"]')?.textContent?.trim()).toBe(DISCLAIMER);
  });

  it("styles itself with theme variables only: no hardcoded hex colours", () => {
    const styles = [...shell.querySelectorAll("[style]")].map((e) => e.getAttribute("style")!).join(";");
    expect(styles).toContain("var(--");
    expect(styles).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });

  it("is replaced when React mounts", () => {
    const container = document.body.appendChild(document.createElement("div"));
    container.innerHTML = shell.innerHTML;
    root = createRoot(container);
    act(() => root!.render(<App params={{ goal: "general_wellness", seed: 0, autorun: false, embed: true }} />));
    // Embed has no masthead, so the static h1 must be gone, and only React's disclaimer remains.
    expect(container.querySelector("h1")).toBeNull();
    expect(container.querySelectorAll('[role="note"]')).toHaveLength(1);
  });
});
