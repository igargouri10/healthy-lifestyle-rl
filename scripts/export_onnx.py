"""Export a trained SB3 PPO (or the repo's DQN) policy to ONNX for the web app.

The exported graph maps an 18-dim float32 observation batch to raw action
logits (PPO) or Q-values (DQN). The browser picks argmax, which equals
``model.predict(obs, deterministic=True)`` for PPO and greedy DQN.

Usage:
    python scripts/export_onnx.py --ppo-path results/trained_models/ppo_model.zip \
        --out web/public/model/policy.onnx

A check at the end runs onnxruntime on a batch of real env observations and
asserts the argmax actions match SB3's own predictions.
"""

from __future__ import annotations

import _bootstrap  # noqa: F401

import argparse
import json
from pathlib import Path

import numpy as np
import torch

from lifestyle_rl.envs.healthy_lifestyle_env import HealthyLifestyleEnv
from lifestyle_rl.simulation.user_profiles import PROFILE_LIBRARY


class PPOLogits(torch.nn.Module):
    """obs -> action logits, mirroring SB3 ActorCriticPolicy's actor path."""

    def __init__(self, policy):
        super().__init__()
        self.features_extractor = policy.features_extractor
        self.mlp_extractor = policy.mlp_extractor
        self.action_net = policy.action_net

    def forward(self, obs: torch.Tensor) -> torch.Tensor:
        features = self.features_extractor(obs)
        latent_pi = self.mlp_extractor.forward_actor(features)
        return self.action_net(latent_pi)


def collect_obs(n_per_profile: int = 120) -> np.ndarray:
    rng = np.random.default_rng(123)
    obs_list = []
    for profile in PROFILE_LIBRARY:
        env = HealthyLifestyleEnv(profile_name=profile)
        obs, _ = env.reset(seed=int(rng.integers(0, 10_000)))
        for _ in range(n_per_profile):
            obs_list.append(obs)
            obs, _, term, trunc, _ = env.step(int(rng.integers(0, 8)))
            if term or trunc:
                obs, _ = env.reset(seed=int(rng.integers(0, 10_000)))
    return np.stack(obs_list).astype(np.float32)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--ppo-path", default="results/trained_models/ppo_model.zip")
    parser.add_argument("--out", default="web/public/model/policy.onnx")
    parser.add_argument("--meta-out", default="web/public/model/policy.json")
    parser.add_argument("--label", default="PPO (configs/ppo.yaml, seed 0)")
    args = parser.parse_args()

    from stable_baselines3 import PPO

    model = PPO.load(args.ppo_path, device="cpu")
    net = PPOLogits(model.policy).eval()

    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    dummy = torch.zeros(1, HealthyLifestyleEnv.OBS_DIM, dtype=torch.float32)
    torch.onnx.export(
        net, dummy, str(out),
        input_names=["obs"], output_names=["logits"],
        dynamic_axes={"obs": {0: "batch"}, "logits": {0: "batch"}},
        opset_version=17,
        dynamo=False,
    )

    # Verify: onnxruntime argmax == SB3 deterministic predict.
    import onnxruntime as ort

    obs = collect_obs()
    sess = ort.InferenceSession(str(out), providers=["CPUExecutionProvider"])
    logits = sess.run(["logits"], {"obs": obs})[0]
    ort_actions = logits.argmax(axis=1)
    sb3_actions, _ = model.predict(obs, deterministic=True)
    agree = float((ort_actions == sb3_actions).mean())
    with torch.no_grad():
        torch_logits = net(torch.from_numpy(obs)).numpy()
    max_diff = float(np.abs(torch_logits - logits).max())
    print(f"ONNX vs SB3 action agreement: {agree:.4f} on {len(obs)} obs; max |logit diff| = {max_diff:.2e}")
    assert agree == 1.0, "ONNX export disagrees with SB3 predict()"

    meta = {
        "label": args.label,
        "obs_dim": int(HealthyLifestyleEnv.OBS_DIM),
        "n_actions": int(logits.shape[1]),
        "input": "obs",
        "output": "logits",
        "decision": "argmax",
        "check_obs": int(len(obs)),
        "check_agreement": agree,
    }
    Path(args.meta_out).write_text(json.dumps(meta, indent=2) + "\n")
    print(f"Saved {out} ({out.stat().st_size} bytes) and {args.meta_out}")


if __name__ == "__main__":
    main()
