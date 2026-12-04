// @vitest-environment jsdom
import { act, cleanup, render, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Stand-ins for react-three-fiber and drei: record the Canvas props and the
// invalidate() calls without creating a WebGL context.
const fiber = vi.hoisted(() => ({ props: {} as Record<string, unknown>, invalidate: vi.fn() }));
vi.mock("@react-three/fiber", () => ({
  Canvas: (props: { children?: ReactNode }) => {
    fiber.props = props;
    return <>{props.children}</>;
  },
  invalidate: fiber.invalidate,
}));
vi.mock("@react-three/drei", () => ({ View: { Port: () => null } }));

import SharedCanvas from "../../src/three/SharedCanvas";
import { useRedraw } from "../../src/three/redraw";

beforeEach(() => fiber.invalidate.mockClear());
afterEach(cleanup);

describe("SharedCanvas render loop", () => {
  it("draws on demand, not every frame", () => {
    render(<SharedCanvas onContextLost={() => {}} />);
    expect(fiber.props.frameloop).toBe("demand");
  });

  it("redraws when the page scrolls or resizes, so the views follow their cards", () => {
    render(<SharedCanvas onContextLost={() => {}} />);
    fiber.invalidate.mockClear();
    act(() => {
      window.dispatchEvent(new Event("scroll"));
    });
    expect(fiber.invalidate).toHaveBeenCalledTimes(1);
    // Scrolls of an inner container do not bubble; the capture listener still sees them.
    const inner = document.body.appendChild(document.createElement("section"));
    act(() => {
      inner.dispatchEvent(new Event("scroll"));
    });
    expect(fiber.invalidate).toHaveBeenCalledTimes(2);
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    expect(fiber.invalidate).toHaveBeenCalledTimes(3);
    inner.remove();
  });

  it("stops listening when unmounted", () => {
    const { unmount } = render(<SharedCanvas onContextLost={() => {}} />);
    unmount();
    fiber.invalidate.mockClear();
    window.dispatchEvent(new Event("scroll"));
    expect(fiber.invalidate).not.toHaveBeenCalled();
  });
});

describe("useRedraw", () => {
  it("requests a frame after every render, so springs, tweens and the steps clock keep drawing", () => {
    const { rerender } = renderHook(({ v }) => {
      useRedraw();
      return v;
    }, { initialProps: { v: 1 } });
    expect(fiber.invalidate).toHaveBeenCalledTimes(1);
    rerender({ v: 2 });
    rerender({ v: 3 });
    expect(fiber.invalidate).toHaveBeenCalledTimes(3);
  });
});
