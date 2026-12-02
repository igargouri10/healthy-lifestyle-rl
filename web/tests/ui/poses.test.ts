import { describe, expect, it } from "vitest";
import {
  arrowTarget, calendarFlip, dieFace, figureTurn, gaugeRing, heartScale,
  moonHeight, needleAngle, personHeight, stepPace,
} from "../../src/three/poses";
import { GOAL_TYPES } from "../../src/sim/profiles";

const deg = (d: number) => (d * Math.PI) / 180;

describe("calendarFlip", () => {
  it("goes 0, -pi/2, 0 when age changes", () => {
    expect(calendarFlip(30, 31, 0)).toBeCloseTo(0);
    expect(calendarFlip(30, 31, 0.5)).toBeCloseTo(-Math.PI / 2);
    expect(calendarFlip(30, 31, 1)).toBeCloseTo(0);
  });
  it("is 0 when age unchanged, clamps t and ages", () => {
    expect(calendarFlip(30, 30, 0.5)).toBe(0);
    expect(calendarFlip(70, 500, 0.5)).toBe(0);
    expect(calendarFlip(30, 31, 5)).toBeCloseTo(0);
    expect(calendarFlip(30, 31, -2)).toBeCloseTo(0);
  });
});

describe("figureTurn", () => {
  it("selected: t=0 unselected pose, t=1 selected pose", () => {
    expect(figureTurn(true, 0)).toEqual({ rotY: Math.PI / 3, scale: 0.9 });
    expect(figureTurn(true, 1)).toEqual({ rotY: 0, scale: 1.08 });
  });
  it("unselected runs the other way and clamps t", () => {
    expect(figureTurn(false, 0)).toEqual({ rotY: 0, scale: 1.08 });
    expect(figureTurn(false, 1)).toEqual({ rotY: Math.PI / 3, scale: 0.9 });
    expect(figureTurn(true, 9)).toEqual(figureTurn(true, 1));
  });
  it("interpolates linearly", () => {
    expect(figureTurn(true, 0.5).scale).toBeCloseTo(0.99);
  });
});

describe("linear mappings", () => {
  it("personHeight", () => {
    expect(personHeight(150)).toBeCloseTo(1.5);
    expect(personHeight(175)).toBeCloseTo(1.75);
    expect(personHeight(200)).toBeCloseTo(2.0);
    expect(personHeight(10)).toBe(personHeight(150));
    expect(personHeight(999)).toBe(personHeight(200));
  });
  it("needleAngle", () => {
    expect(needleAngle(45)).toBeCloseTo(-deg(110));
    expect(needleAngle(87.5)).toBeCloseTo(0);
    expect(needleAngle(130)).toBeCloseTo(deg(110));
    expect(needleAngle(500)).toBe(needleAngle(130));
    expect(needleAngle(0)).toBe(needleAngle(45));
  });
  it("stepPace", () => {
    expect(stepPace(2000)).toBeCloseTo(3.6);
    expect(stepPace(8000)).toBeCloseTo(2.2);
    expect(stepPace(14000)).toBeCloseTo(0.8);
    expect(stepPace(0)).toBe(stepPace(2000));
    expect(stepPace(99999)).toBe(stepPace(14000));
  });
  it("moonHeight", () => {
    expect(moonHeight(5.5)).toBeCloseTo(0.1);
    expect(moonHeight(9)).toBeCloseTo(1.0);
    expect(moonHeight(7.25)).toBeCloseTo(0.55);
    expect(moonHeight(0)).toBe(moonHeight(5.5));
    expect(moonHeight(20)).toBe(moonHeight(9));
  });
});

describe("arrowTarget", () => {
  it("returns 5 distinct points inside the disc, maintenance at centre", () => {
    const pts = GOAL_TYPES.map((g) => arrowTarget(g));
    expect(new Set(pts.map((p) => p.join(","))).size).toBe(5);
    for (const [x, y] of pts) expect(Math.hypot(x, y)).toBeLessThanOrEqual(0.6);
    expect(arrowTarget("maintenance")).toEqual([0, 0]);
  });
});

describe("dieFace", () => {
  it("is deterministic on seed % 6", () => {
    expect(dieFace(7)).toEqual(dieFace(1));
    expect(dieFace(-1)).toEqual(dieFace(5));
  });
  it("six distinct faces, multiples of pi/2", () => {
    const faces = [0, 1, 2, 3, 4, 5].map(dieFace);
    expect(new Set(faces.map((f) => `${f.rotX},${f.rotY}`)).size).toBe(6);
    for (const f of faces) {
      expect(Math.abs((f.rotX / (Math.PI / 2)) % 1)).toBeCloseTo(0);
      expect(Math.abs((f.rotY / (Math.PI / 2)) % 1)).toBeCloseTo(0);
    }
  });
});

describe("gauge and heart", () => {
  it("gaugeRing clamps 0-1", () => {
    expect(gaugeRing(0.4)).toBe(0.4);
    expect(gaugeRing(-1)).toBe(0);
    expect(gaugeRing(3)).toBe(1);
  });
  it("heartScale", () => {
    expect(heartScale(0)).toBeCloseTo(0.7);
    expect(heartScale(1)).toBeCloseTo(1.2);
    expect(heartScale(5)).toBeCloseTo(1.2);
    expect(heartScale(-5)).toBeCloseTo(0.7);
  });
});
