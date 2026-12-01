/**
 * JS vs Python parity. The fixture is produced by
 * `python scripts/export_parity_fixtures.py` from the original Python env.
 * For each (profile, seed, action sequence) the TypeScript env must reproduce
 * the sampled profile, every observation, reward, reward component and
 * safety intervention.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NumpyGenerator } from "../src/sim/rng";
import { HealthyLifestyleEnv } from "../src/sim/env";
import { RuleBasedPolicy } from "../src/sim/baselines";
import type { GoalType } from "../src/sim/profiles";

interface Fixture {
  numpy_version: string;
  rng: { seed: number; draws: [string, number, number, number][] }[];
  rollouts: {
    profile_name: GoalType;
    seed: number;
    policy: "scripted" | "rule_based";
    sampled_profile: Record<string, number | string>;
    initial_obs: number[];
    steps: {
      action: number;
      obs: number[];
      reward: number;
      info: {
        safety_intervention_applied: boolean;
        unsafe_proposal: boolean;
        clipped_components: string[];
        current_weight_kg: number;
        weight_trend_7d: number;
        adherence_score: number;
        recovery_score: number;
        energy_score: number;
        calorie_target: number;
        sleep_hours: number;
        steps: number;
        reward_components: Record<string, number>;
      };
    }[];
  }[];
}

const fixture: Fixture = JSON.parse(readFileSync(join(__dirname, "fixtures", "parity.json"), "utf8"));

// Float64 arithmetic is replicated op-for-op; the only possible drift is a
// last-bit difference between C libm and V8 in exp/log1p, so allow a hair.
const TOL = 1e-9;
const close = (a: number, b: number, tol = TOL) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

describe("NumPy RNG port", () => {
  for (const { seed, draws } of fixture.rng) {
    it(`matches default_rng(${seed}) draw-for-draw`, () => {
      const rng = new NumpyGenerator(seed);
      for (const [kind, a, b, expected] of draws) {
        if (kind === "integers" || (a === 0 && b === 1)) {
          // Raw bit-stream outputs: must be identical.
          const got = kind === "normal" ? rng.normal(a, b) : rng.integers(a, b);
          expect(got).toBe(expected);
        } else {
          // NumPy's C build may fuse `loc + scale * z` into one FMA (it does
          // on arm64), which JS cannot express; allow a couple of ULPs.
          const got = rng.normal(a, b);
          expect(Math.abs(got - expected)).toBeLessThanOrEqual(4 * Number.EPSILON * Math.max(Math.abs(expected), Math.abs(a)));
        }
      }
    });
  }
});

describe("HealthyLifestyleEnv parity", () => {
  for (const r of fixture.rollouts) {
    it(`${r.profile_name} seed=${r.seed} policy=${r.policy}`, () => {
      const env = new HealthyLifestyleEnv();
      let { obs, info } = env.reset(r.seed, { profileName: r.profile_name, jitterProfile: true });

      const sp = r.sampled_profile;
      expect(env.profile.age).toBe(sp.age);
      expect(env.profile.heightCm).toBe(sp.height_cm);
      expect(env.profile.initialWeightKg).toBe(sp.initial_weight_kg);
      expect(env.profile.activityBaselineSteps).toBe(sp.activity_baseline_steps);
      expect(env.profile.sleepBaselineH).toBe(sp.sleep_baseline_h);
      expect(Array.from(obs)).toEqual(r.initial_obs);

      const rule = new RuleBasedPolicy();
      let maxErr = 0;
      for (const [t, ref] of r.steps.entries()) {
        const action = r.policy === "rule_based" ? rule.act(obs, info) : ref.action;
        expect(action, `day ${t} action`).toBe(ref.action);
        const out = env.step(action);
        obs = out.obs;
        info = out.info;

        expect(out.info.safetyInterventionApplied, `day ${t} intervention`).toBe(ref.info.safety_intervention_applied);
        expect(out.info.unsafeProposal, `day ${t} unsafe`).toBe(ref.info.unsafe_proposal);
        expect(out.info.clippedComponents, `day ${t} clipped`).toEqual(ref.info.clipped_components);
        expect(out.info.steps, `day ${t} steps`).toBe(ref.info.steps);

        const pairs: [number, number, string][] = [
          [out.reward, ref.reward, "reward"],
          [out.info.currentWeightKg, ref.info.current_weight_kg, "weight"],
          [out.info.weightTrend7d, ref.info.weight_trend_7d, "trend"],
          [out.info.adherenceScore, ref.info.adherence_score, "adherence"],
          [out.info.recoveryScore, ref.info.recovery_score, "recovery"],
          [out.info.energyScore, ref.info.energy_score, "energy"],
          [out.info.calorieTarget, ref.info.calorie_target, "calorie_target"],
          [out.info.sleepHours, ref.info.sleep_hours, "sleep"],
        ];
        for (const [k, v] of Object.entries(ref.info.reward_components)) {
          pairs.push([(out.info.rewardComponents as Record<string, number>)[k], v, `component ${k}`]);
        }
        for (const [got, want, label] of pairs) {
          maxErr = Math.max(maxErr, Math.abs(got - want));
          expect(close(got, want), `day ${t} ${label}: js=${got} py=${want}`).toBe(true);
        }
        // Observations are float32 in both implementations.
        for (let i = 0; i < obs.length; i++) {
          expect(close(obs[i], ref.obs[i], 1e-6), `day ${t} obs[${i}]: js=${obs[i]} py=${ref.obs[i]}`).toBe(true);
        }
      }
      expect(env.state.dayIndex).toBe(r.steps.length);
      expect(maxErr).toBeLessThan(1e-9);
    });
  }
});
