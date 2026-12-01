"""Export Python reference rollouts for the web app's JS/Python parity test.

The TypeScript port in ``web/src/sim`` reproduces NumPy's ``default_rng``
stream bit-for-bit, so for a fixed seed and the same action sequence both
implementations should produce the same observations, rewards and safety
interventions. This script writes the Python side of that comparison.

Output: web/tests/fixtures/parity.json

Usage:
    python scripts/export_parity_fixtures.py
"""

from __future__ import annotations

import _bootstrap  # noqa: F401

import json
from pathlib import Path

import numpy as np

from lifestyle_rl.agents.baselines import RuleBasedPolicy
from lifestyle_rl.envs.healthy_lifestyle_env import HealthyLifestyleEnv
from lifestyle_rl.simulation.user_profiles import PROFILE_LIBRARY

OUT = Path(__file__).resolve().parents[1] / "web" / "tests" / "fixtures" / "parity.json"
SEEDS = [0, 7, 42]


def rng_fixtures() -> list:
    """Raw draws so RNG bugs show up before env-level mismatches."""
    rows = []
    for seed in [0, 1, 42, 123456789, 2**40 + 3]:
        rng = np.random.default_rng(seed)
        draws = []
        # Interleave the exact draw kinds the simulator uses.
        for i in range(200):
            kind = i % 4
            if kind == 0:
                draws.append(["normal", 0.0, 1.0, float(rng.normal(0.0, 1.0))])
            elif kind == 1:
                draws.append(["integers", -3, 4, int(rng.integers(-3, 4))])
            elif kind == 2:
                draws.append(["normal", 0.01, 0.015, float(rng.normal(0.01, 0.015))])
            else:
                draws.append(["integers", -700, 700, int(rng.integers(-700, 700))])
        rows.append({"seed": seed, "draws": draws})
    return rows


def info_view(info: dict) -> dict:
    return {
        "safety_intervention_applied": bool(info["safety_intervention_applied"]),
        "unsafe_proposal": bool(info["unsafe_proposal"]),
        "clipped_components": list(info["clipped_components"]),
        "current_weight_kg": float(info["current_weight_kg"]),
        "weight_trend_7d": float(info["weight_trend_7d"]),
        "adherence_score": float(info["adherence_score"]),
        "recovery_score": float(info["recovery_score"]),
        "energy_score": float(info["energy_score"]),
        "calorie_target": float(info["calorie_target"]),
        "sleep_hours": float(info["sleep_hours"]),
        "steps": int(info["steps"]),
        "reward_components": {k: float(v) for k, v in info["reward_components"].items()},
    }


def rollout(profile: str, seed: int, policy: str) -> dict:
    env = HealthyLifestyleEnv(profile_name=profile)
    obs, info = env.reset(seed=seed)
    p = env.profile
    record = {
        "profile_name": profile,
        "seed": seed,
        "policy": policy,
        "sampled_profile": {
            "age": int(p.age), "sex_code": int(p.sex_code), "height_cm": float(p.height_cm),
            "initial_weight_kg": float(p.initial_weight_kg), "goal_type": p.goal_type,
            "activity_baseline_steps": int(p.activity_baseline_steps),
            "sleep_baseline_h": float(p.sleep_baseline_h),
        },
        "initial_obs": [float(x) for x in obs],
        "steps": [],
    }
    rule = RuleBasedPolicy()
    # Scripted actions cycle through every action id, including ones that
    # trip the safety layer, so every branch gets exercised.
    action_rng = np.random.default_rng(10_000 + seed)
    done = False
    while not done:
        if policy == "rule_based":
            a = rule.act(obs, info)
        else:
            a = int(action_rng.integers(0, 8))
        obs, r, term, trunc, info = env.step(a)
        record["steps"].append({
            "action": int(a),
            "obs": [float(x) for x in obs],
            "reward": float(r),
            "info": info_view(info),
        })
        done = term or trunc
    return record


def main() -> None:
    rollouts = []
    for profile in PROFILE_LIBRARY:
        for seed in SEEDS:
            for policy in ("scripted", "rule_based"):
                rollouts.append(rollout(profile, seed, policy))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, "w") as f:
        json.dump({"numpy_version": np.__version__, "rng": rng_fixtures(), "rollouts": rollouts}, f)
    print(f"Wrote {len(rollouts)} rollouts -> {OUT}")


if __name__ == "__main__":
    main()
