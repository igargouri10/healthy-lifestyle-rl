// @vitest-environment jsdom
import { Theme } from "@astryxdesign/core/theme";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultThemeSlug, themes } from "../../src/astryx-themes";
import { profileFromPersona } from "../../src/state/profile";
import { ThreeStage } from "../../src/three/ThreeStage";
import { hasWebGL } from "../../src/three/webgl";
import { useState } from "react";
import type { UserProfile } from "../../src/sim/profiles";
import type { EpisodeResult } from "../../src/rollout";
import { goalMarkers, ProfilePanel, type ProfileResult } from "../../src/ui/ProfilePanel";
import { trackX, TRACK_HALF } from "../../src/three/poses";

// jsdom has no WebGL: force the icon fallback and never touch three.js.
vi.mock("../../src/three/webgl", () => ({ hasWebGL: vi.fn(() => false) }));
// Light stand-ins for the lazy three.js modules, so the test would see a
// canvas or a 3D view quickly if the fallback logic let them load.
vi.mock("../../src/three/SharedCanvas", () => ({ default: () => <canvas /> }));
vi.mock("../../src/three/AttributeViews", () => ({ AttributeView: () => <span data-three-view="" /> }));

afterEach(cleanup);

const LABELS = ["Age", "Sex", "Height", "Weight", "Goal", "Daily steps", "Sleep", "Scenario #"] as const;

const ICON_CLASS: Record<(typeof LABELS)[number], string> = {
  Age: "lucide-calendar",
  Sex: "lucide-user",
  Height: "lucide-ruler",
  Weight: "lucide-scale",
  Goal: "lucide-target",
  "Daily steps": "lucide-footprints",
  Sleep: "lucide-moon",
  "Scenario #": "lucide-dices",
};

function setup(goal: Parameters<typeof profileFromPersona>[0] = "general_wellness", result?: ProfileResult) {
  const onChange = vi.fn();
  const onSeedChange = vi.fn();
  render(
    <Theme theme={themes[defaultThemeSlug]}>
      <ThreeStage>
        <ProfilePanel
          profile={profileFromPersona(goal)}
          seed={7}
          onChange={onChange}
          onSeedChange={onSeedChange}
          result={result}
        />
      </ThreeStage>
    </Theme>,
  );
  return { onChange, onSeedChange };
}

/** A ProfilePanel that owns its state, so the slider and the field can be checked together. */
function Stateful({ onChange }: { onChange: (p: UserProfile) => void }) {
  const [profile, setProfile] = useState(() => profileFromPersona("general_wellness"));
  return (
    <Theme theme={themes[defaultThemeSlug]}>
      <ThreeStage>
        <ProfilePanel
          profile={profile}
          seed={7}
          onChange={(p) => {
            onChange(p);
            setProfile(p);
          }}
          onSeedChange={() => {}}
        />
      </ThreeStage>
    </Theme>
  );
}

describe("number fields next to the sliders", () => {
  const FIELDS = [
    ["Age", "Age in years", "years"],
    ["Height", "Height in cm", "cm"],
    ["Weight", "Weight in kg", "kg"],
    ["Daily steps", "Daily steps", "steps"],
    ["Sleep", "Sleep in hours", "hours"],
  ] as const;

  const field = (card: string, name: string) =>
    within(screen.getByRole("group", { name: card })).getByRole("spinbutton", { name: new RegExp(`^${name}`) });
  const slider = (card: string) => within(screen.getByRole("group", { name: card })).getByRole("slider");
  const type = (input: HTMLElement, text: string) => {
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: text } });
    fireEvent.blur(input);
  };

  it.each(FIELDS)("the %s card has a labelled number field with its unit", (card, name, unit) => {
    render(<Stateful onChange={() => {}} />);
    const input = field(card, name);
    expect(input).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: card })).getByText(unit)).toBeInTheDocument();
  });

  it("a typed value commits on blur and moves the slider", () => {
    const onChange = vi.fn();
    render(<Stateful onChange={onChange} />);
    type(field("Weight", "Weight in kg"), "90");
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ initialWeightKg: 90 }));
    expect(slider("Weight")).toHaveAttribute("aria-valuenow", "90");
  });

  it("a typed value commits on Enter", () => {
    const onChange = vi.fn();
    render(<Stateful onChange={onChange} />);
    const input = field("Age", "Age in years");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "50" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ age: 50 }));
  });

  it("moving the slider updates the field", () => {
    render(<Stateful onChange={() => {}} />);
    const before = Number(slider("Daily steps").getAttribute("aria-valuenow"));
    fireEvent.keyDown(slider("Daily steps"), { key: "ArrowRight" });
    expect(field("Daily steps", "Daily steps")).toHaveValue(
      new Intl.NumberFormat("en-US").format(before + 100),
    );
  });

  it("the − and + buttons flank the field and move one step", () => {
    const onChange = vi.fn();
    render(<Stateful onChange={onChange} />);
    const sleep = Number(slider("Sleep").getAttribute("aria-valuenow"));
    fireEvent.click(screen.getByRole("button", { name: "Increase sleep by 0.1" }));
    expect(onChange.mock.lastCall?.[0].sleepBaselineH).toBeCloseTo(sleep + 0.1, 6);
    expect(field("Sleep", "Sleep in hours")).toHaveValue((sleep + 0.1).toFixed(1));
    const weight = Number(slider("Weight").getAttribute("aria-valuenow"));
    fireEvent.click(screen.getByRole("button", { name: "Decrease weight by 0.5" }));
    expect(onChange.mock.lastCall?.[0].initialWeightKg).toBe(weight - 0.5);
    const steps = Number(slider("Daily steps").getAttribute("aria-valuenow"));
    fireEvent.click(screen.getByRole("button", { name: "Increase daily steps by 100" }));
    expect(onChange.mock.lastCall?.[0].activityBaselineSteps).toBe(steps + 100);
    // Order in the card: −, field, +.
    const card = screen.getByRole("group", { name: "Age" });
    const order = [
      within(card).getByRole("button", { name: "Decrease age by 1" }),
      field("Age", "Age in years"),
      within(card).getByRole("button", { name: "Increase age by 1" }),
    ];
    expect(order[0].compareDocumentPosition(order[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(order[1].compareDocumentPosition(order[2]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("the − button is disabled at the minimum and + at the maximum", () => {
    const onChange = vi.fn();
    render(<Stateful onChange={onChange} />);
    type(field("Age", "Age in years"), "18");
    const dec = screen.getByRole("button", { name: "Decrease age by 1" });
    expect(dec).toHaveAttribute("aria-disabled", "true");
    onChange.mockClear();
    fireEvent.click(dec);
    expect(onChange).not.toHaveBeenCalled();
    type(field("Height", "Height in cm"), "200");
    expect(screen.getByRole("button", { name: "Increase height by 1" })).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByRole("button", { name: "Decrease height by 1" })).not.toHaveAttribute("aria-disabled", "true");
  });

  it.each([
    ["Age", "years"],
    ["Height", "cm"],
    ["Weight", "kg"],
    ["Daily steps", "steps"],
    ["Sleep", "hours"],
  ])("the %s header shows the unit, not a duplicate of the value", (card, unit) => {
    render(<Stateful onChange={() => {}} />);
    const group = screen.getByRole("group", { name: card });
    const value = (field(card, card) as HTMLInputElement).value;
    expect(within(group).queryAllByText((_, el) => el?.textContent === value && el.tagName !== "INPUT")).toHaveLength(0);
    expect(within(group).getByText(unit)).toBeInTheDocument();
  });

  it("an out-of-range value is clamped and an off-step value snaps", () => {
    const onChange = vi.fn();
    render(<Stateful onChange={onChange} />);
    type(field("Weight", "Weight in kg"), "500");
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ initialWeightKg: 130 }));
    type(field("Daily steps", "Daily steps"), "8040");
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ activityBaselineSteps: 8000 }));
  });

  it.each(["abc", ""])("an invalid entry (%j) reverts to the last valid value", (text) => {
    const onChange = vi.fn();
    render(<Stateful onChange={onChange} />);
    type(field("Height", "Height in cm"), "170");
    onChange.mockClear();
    type(field("Height", "Height in cm"), text);
    expect(onChange).not.toHaveBeenCalled();
    expect(field("Height", "Height in cm")).toHaveValue("170");
    expect(slider("Height")).toHaveAttribute("aria-valuenow", "170");
  });

  it("an invalid entry reverts on Enter too", () => {
    const onChange = vi.fn();
    render(<Stateful onChange={onChange} />);
    const before = slider("Age").getAttribute("aria-valuenow");
    const input = field("Age", "Age in years");
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "old" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).not.toHaveBeenCalled();
    expect(field("Age", "Age in years")).toHaveValue(before);
  });
});

describe("ProfilePanel", () => {
  it("renders the 8 attribute cards", () => {
    setup();
    for (const label of LABELS) {
      expect(screen.getByRole("group", { name: label })).toBeInTheDocument();
    }
  });

  it("lists all 5 personas in the Goal selector", () => {
    setup();
    const card = screen.getByRole("group", { name: "Goal" });
    fireEvent.click(within(card).getByRole("combobox"));
    const names = screen.getAllByRole("option").map((o) => o.textContent);
    expect(names).toEqual([
      "Maintenance",
      "General wellness",
      "Activity consistency",
      "Gradual weight management",
      "Performance support",
    ]);
  });

  it("choosing a goal fills in that persona's values", () => {
    const { onChange } = setup("general_wellness");
    const card = screen.getByRole("group", { name: "Goal" });
    fireEvent.click(within(card).getByRole("combobox"));
    fireEvent.click(screen.getByRole("option", { name: "Activity consistency" }));
    expect(onChange).toHaveBeenLastCalledWith(profileFromPersona("activity_consistency"));
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ age: 42, sexCode: 1, heightCm: 182, initialWeightKg: 85, activityBaselineSteps: 4500 }),
    );
  });

  it.each([
    ["maintenance", "Aim: keep weight within ±0.1 kg a week"],
    ["gradual_management", "Aim: lose 0.05–0.4 kg a week"],
    ["performance_support", "Aim: change −0.1 to +0.2 kg a week"],
  ] as const)("the Goal card states the %s aim as a weekly weight band", (goal, aim) => {
    setup(goal);
    expect(within(screen.getByRole("group", { name: "Goal" })).getByText(aim)).toBeInTheDocument();
  });

  describe("result markers on the goal band", () => {
    // Only startWeightKg and the last day's weightKg matter here.
    const episode = (start: number, final: number) =>
      ({ startWeightKg: start, days: Array.from({ length: 60 }, (_, i) => ({ weightKg: i === 59 ? final : start })) }) as unknown as EpisodeResult;

    it("places each policy at its average weekly change, (final - start) / 60 x 7, clamped to the track", () => {
      const m = goalMarkers({ ppo: episode(80, 77), rule: episode(80, 80.6) });
      expect(m.ppo).toBeCloseTo(trackX(-0.35));
      expect(m.rule).toBeCloseTo(trackX(0.07));
      expect(goalMarkers({ ppo: episode(80, 60), rule: episode(60, 80) })).toEqual({ ppo: -TRACK_HALF, rule: TRACK_HALF });
    });

    it("shows the legend only with a result", () => {
      setup("general_wellness");
      const card = () => screen.getByRole("group", { name: "Goal" });
      expect(within(card()).queryByTestId("goal-legend")).toBeNull();
      cleanup();
      setup("general_wellness", { ppo: episode(80, 79), rule: episode(80, 79.5) });
      expect(within(card()).getByTestId("goal-legend")).toHaveTextContent(
        "▲ PPO ▲ Rule-based: average weekly change in the last run",
      );
    });
  });

  it("with WebGL the goal band has an HTML scale under it: −0.5 kg, 0, +0.5 kg", async () => {
    vi.mocked(hasWebGL).mockReturnValue(true);
    try {
      setup();
      const card = screen.getByRole("group", { name: "Goal" });
      await waitFor(() => expect(within(card).getByText("−0.5 kg")).toBeInTheDocument());
      expect(within(card).getByText("0")).toBeInTheDocument();
      expect(within(card).getByText("+0.5 kg")).toBeInTheDocument();
    } finally {
      vi.mocked(hasWebGL).mockReturnValue(false);
    }
  });

  it("without WebGL the goal card shows no scale (there is no band to read)", () => {
    setup();
    expect(within(screen.getByRole("group", { name: "Goal" })).queryByText("+0.5 kg")).toBeNull();
  });

  it("changing the Weight slider to 90 calls onChange with initialWeightKg 90", () => {
    // activity_consistency starts at 85 kg; PageUp moves 10 steps of 0.5 kg.
    const { onChange } = setup("activity_consistency");
    const card = screen.getByRole("group", { name: "Weight" });
    fireEvent.keyDown(within(card).getByRole("slider"), { key: "PageUp" });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ initialWeightKg: 90 }));
  });

  it("the Scenario # card explains the seed in plain words, with an InfoTip", () => {
    setup();
    const card = screen.getByRole("group", { name: "Scenario #" });
    expect(
      within(card).getByText(
        "Each number is a different but repeatable run of the simulator's random daily ups and downs. Same number, same days — so you can compare fairly or share a result.",
      ),
    ).toBeInTheDocument();
    const tip = within(card).getByRole("button", { name: "About Scenario #" });
    fireEvent.click(tip);
    expect(screen.getAllByText("Also called a random seed.").length).toBeGreaterThan(0);
    expect(within(card).getByRole("spinbutton", { name: /^Scenario #/ })).toHaveValue("7");
  });

  it("'Roll a new scenario' calls onSeedChange with an integer in 0-999,999", () => {
    const { onSeedChange } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Roll a new scenario" }));
    expect(onSeedChange).toHaveBeenCalledTimes(1);
    const seed = onSeedChange.mock.calls[0][0];
    expect(Number.isInteger(seed)).toBe(true);
    expect(seed).toBeGreaterThanOrEqual(0);
    expect(seed).toBeLessThanOrEqual(999_999);
  });

  it("without WebGL each card shows its Lucide icon in place of a 3D view", async () => {
    setup();
    // ThreeStage checks WebGL one frame after first paint.
    await waitFor(() => expect(hasWebGL).toHaveBeenCalled());
    // Give the (mocked) lazy modules time to resolve and React's Suspense
    // reveal throttle (300 ms) time to pass; nothing 3D should mount.
    await act(() => new Promise((resolve) => setTimeout(resolve, 500)));
    for (const label of LABELS) {
      const card = screen.getByRole("group", { name: label });
      const fallback = within(card).getByRole("img", { name: `${label} illustration` });
      expect(fallback.querySelector(`svg.${ICON_CLASS[label]}`)).not.toBeNull();
    }
    expect(document.querySelector("canvas")).toBeNull();
    expect(document.querySelector("[data-three-view]")).toBeNull();
  });

  describe("at phone width (480 px and below)", () => {
    afterEach(() => vi.unstubAllGlobals());
    const stubPhone = (phone: boolean) =>
      vi.stubGlobal(
        "matchMedia",
        (query: string) =>
          ({
            matches: phone && query.includes("max-width: 480px"),
            media: query,
            addEventListener: () => {},
            removeEventListener: () => {},
            addListener: () => {},
            removeListener: () => {},
            onchange: null,
            dispatchEvent: () => false,
          }) as unknown as MediaQueryList,
      );
    const span = (label: string) =>
      (screen.getByRole("group", { name: label }).closest('[style*="grid-column"]') as HTMLElement | null)?.style
        .gridColumn;

    it("the Sex card (and Age, its row partner) span the full row so Female/Male never truncate", () => {
      stubPhone(true);
      setup();
      expect(span("Sex")).toBe("1 / -1");
      expect(span("Age")).toBe("1 / -1");
      expect(span("Height")).toBeUndefined();
      const sex = screen.getByRole("group", { name: "Sex" });
      expect(within(sex).getByRole("radio", { name: "Female" })).toBeInTheDocument();
    });

    it("wider screens keep every card in its own grid cell", () => {
      stubPhone(false);
      setup();
      expect(span("Sex")).toBeUndefined();
      expect(span("Age")).toBeUndefined();
    });
  });
});
