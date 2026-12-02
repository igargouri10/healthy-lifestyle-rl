import { describe, expect, it } from "vitest";
import { clampProfile, parseParams, profileFromPersona } from "../../src/state/profile";

describe("parseParams", () => {
  it("falls back on bad goal and negative seed", () => {
    expect(parseParams("?goal=foo&seed=-5")).toEqual({
      goal: "general_wellness", seed: 0, autorun: false, embed: false,
    });
  });
  it("clamps huge seed and zeroes non-numeric", () => {
    expect(parseParams("?seed=1e9").seed).toBe(999999);
    expect(parseParams("?seed=abc").seed).toBe(0);
  });
  it("reads all four params", () => {
    expect(parseParams("?goal=gradual_management&seed=42&autorun=1&embed=1")).toEqual({
      goal: "gradual_management", seed: 42, autorun: true, embed: true,
    });
  });
  it("booleans are true only for exactly 1", () => {
    expect(parseParams("?embed=0&autorun=true")).toMatchObject({ embed: false, autorun: false });
    expect(parseParams("?embed")).toMatchObject({ embed: false });
  });
});

describe("profileFromPersona", () => {
  it("returns the persona values named custom", () => {
    expect(profileFromPersona("gradual_management")).toMatchObject({
      name: "custom", goalType: "gradual_management", age: 47, sexCode: 0,
      heightCm: 170, initialWeightKg: 82, activityBaselineSteps: 5000, sleepBaselineH: 7.0,
    });
  });
});

describe("clampProfile", () => {
  it("clamps ranges and rounds integers", () => {
    const base = profileFromPersona("general_wellness");
    const c = clampProfile({ ...base, age: 12.7, sleepBaselineH: 11 });
    expect(c.age).toBe(18);
    expect(c.sleepBaselineH).toBe(9);
    const d = clampProfile({ ...base, age: 40.4, activityBaselineSteps: 5049, initialWeightKg: 70.3 });
    expect(d.age).toBe(40);
    expect(d.activityBaselineSteps).toBe(5000);
    expect(d.initialWeightKg).toBe(70.5);
  });
});
