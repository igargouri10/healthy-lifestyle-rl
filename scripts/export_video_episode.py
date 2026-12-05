"""Export the fixed episode the 45-second Remotion walkthrough replays.

Persona: general_wellness, un-jittered (the web's ``profileFromPersona``
profile). Scans seeds 0-999 and keeps the first one where the trained PPO
policy (deterministic) triggers at least one safety intervention, then writes
both PPO's and the rule-based baseline's 60 days for that seed in the web's
``EpisodeResult`` shape (``web/src/rollout.ts``).

Output: web/src/video/episode.json

Usage:
    .venv/bin/python scripts/export_video_episode.py
"""

from __future__ import annotations

import _bootstrap  # noqa: F401

import json
import sys
from pathlib import Path


from lifestyle_rl.agents.baselines import RuleBasedPolicy
from lifestyle_rl.envs.healthy_lifestyle_env import HealthyLifestyleEnv

REPO_ROOT = Path(__file__).resolve().parents[1]
OUT = REPO_ROOT / "web" / "src" / "video" / "episode.json"
PPO_PATH = REPO_ROOT / "results" / "trained_models" / "ppo_model.zip"
PERSONA = "general_wellness"
SEEDS = range(0, 1000)
OPTIONS = {"profile_name": PERSONA, "jitter_profile": False}


def ppo_act_fn(model):
    """Deterministic PPO action plus the softmax probability of that action."""
    import torch

    def act(obs, info):
        action, _ = model.predict(obs, deterministic=True)
        action = int(action)
        obs_t, _ = model.policy.obs_to_tensor(obs)
        with torch.no_grad():
            probs = model.policy.get_distribution(obs_t).distribution.probs[0]
        return action, float(probs[action])

    return act


def rule_act_fn():
    rule = RuleBasedPolicy()
    return lambda obs, info: (int(rule.act(obs, info)), None)


def day_record(env: HealthyLifestyleEnv, action: int, reward: float, info: dict, confidence) -> dict:
    rec = {
        "day": int(env.state.day_index),
        "action": int(action),
        "actionMeaning": str(info["action_meaning"]),
        "intervention": bool(info["safety_intervention_applied"]),
        "unsafe": bool(info["unsafe_proposal"]),
        "clipped": [str(c) for c in info["clipped_components"]],
        "reward": float(reward),
        "weightKg": float(info["current_weight_kg"]),
        "sleepH": float(info["sleep_hours"]),
        "steps": int(info["steps"]),
        "adherence": float(info["adherence_score"]),
        "recovery": float(info["recovery_score"]),
        "calorieTarget": float(info["calorie_target"]),
    }
    if confidence is not None:
        rec["confidence"] = confidence
    return rec


def run_episode(policy: str, act, seed: int) -> dict:
    env = HealthyLifestyleEnv(profile_name=PERSONA, jitter_profile=False)
    obs, info = env.reset(seed=seed, options=OPTIONS)
    start_weight = float(env.profile.initial_weight_kg)
    days, total, done = [], 0.0, False
    while not done:
        action, confidence = act(obs, info)
        obs, reward, term, trunc, info = env.step(action)
        total += float(reward)
        days.append(day_record(env, action, reward, info, confidence))
        done = term or trunc
    return {
        "policy": policy,
        "days": days,
        "totalReward": total,
        "interventions": sum(1 for d in days if d["intervention"]),
        "startWeightKg": start_weight,
    }


def profile_json() -> dict:
    env = HealthyLifestyleEnv(profile_name=PERSONA, jitter_profile=False)
    env.reset(seed=0, options=OPTIONS)
    p = env.profile
    return {
        "name": "custom",  # matches the web's profileFromPersona
        "age": int(p.age),
        "sexCode": int(p.sex_code),
        "heightCm": float(p.height_cm),
        "initialWeightKg": float(p.initial_weight_kg),
        "goalType": str(p.goal_type),
        "activityBaselineSteps": int(p.activity_baseline_steps),
        "sleepBaselineH": float(p.sleep_baseline_h),
    }


def main() -> int:
    if not PPO_PATH.exists():
        print(f"PPO model not found at {PPO_PATH}", file=sys.stderr)
        return 1
    from stable_baselines3 import PPO

    model = PPO.load(str(PPO_PATH))
    ppo_act = ppo_act_fn(model)
    for seed in SEEDS:
        ppo = run_episode("ppo", ppo_act, seed)
        if ppo["interventions"] >= 1:
            break
    else:
        print(
            f"No seed in {SEEDS.start}-{SEEDS.stop - 1} gives PPO a safety intervention "
            f"for {PERSONA}; nothing written.",
            file=sys.stderr,
        )
        return 1

    rule = run_episode("rule_based", rule_act_fn(), seed)
    payload = {"persona": PERSONA, "seed": seed, "profile": profile_json(), "ppo": ppo, "rule": rule}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, "w") as f:
        json.dump(payload, f, indent=1)
        f.write("\n")
    clip_days = [d["day"] for d in ppo["days"] if d["intervention"]]
    print(f"Seed {seed}: PPO total {ppo['totalReward']:.2f}, {ppo['interventions']} intervention(s) on day(s) {clip_days}")
    print(f"         rule-based total {rule['totalReward']:.2f}, {rule['interventions']} intervention(s)")
    print(f"Wrote {OUT}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
