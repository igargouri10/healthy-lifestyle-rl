# Healthy Lifestyle RL

**Safe Deep Reinforcement Learning for Personalized Nutrition, Sleep, and Activity Recommendation**

Healthy Lifestyle RL is a reinforcement learning capstone project that models daily lifestyle planning as a sequential decision-making problem. The project introduces a custom Gymnasium-compatible environment where agents learn safe recommendation policies for nutrition, sleep, and activity across simulated user profiles. The repository compares random, rule-based, DQN, and PPO agents, includes Bayesian hyperparameter tuning, and documents why certain advanced RL methods such as multi-agent coordination and robotics simulators were not selected for this single-agent environment.

This is a course capstone for EECS 590 (Reinforcement Learning).

## Safety disclaimer

**This project is for simulation and academic RL research only. It is not a medical tool and the trained agents do not provide medical advice.** The simulated transition model is intentionally simple and is not validated against any clinical data. Any reference to calories, sleep, activity, or body weight is a *simulation parameter inside an environment*. The configurable safety layer keeps the agent inside a sensible behavioral envelope (no extreme restriction, no sudden activity jumps, no sleep deprivation, no overshoot on protein intake), but it is not a substitute for professional medical guidance.

## Why this is an RL problem

Daily lifestyle planning is a sequential decision problem with delayed feedback, partial observability, and a need to balance multiple long-horizon objectives (adherence, recovery, goal progress, safety). A myopic rule-based planner can reach the lowest-hanging fruit but cannot learn the compounding effects of recovery debt, adherence drift, or progressive overload. The MDP formulation gives the agent the credit assignment it needs to schedule small daily adjustments whose value only shows up days later.

## MDP formulation

- **States** (18-dim, normalized): age, sex code, height, initial weight, goal type, plus the dynamic features current weight, 7-day weight trend, calorie target, actual calorie intake, protein/carbs/fat, sleep hours, daily steps, recovery score, adherence score, energy score, and a normalized day index.
- **Actions** (8 discrete): `maintain`, `decrease calorie target`, `increase calorie target`, `increase activity`, `prioritize recovery`, `increase sleep target`, `raise protein`, `rebalance toward carbs`. The agent never sets absolute values — only adjustments, which the safety layer then clips.
- **Transition** ``T(s, a) -> s'``: implemented in `src/lifestyle_rl/simulation/transition_model.py`. A combination of deterministic adherence-weighted execution of targets plus Gaussian noise on intake, sleep, and steps; slow weight drift from cumulative calorie balance; recovery and energy scores driven by sleep and load.
- **Reward**: decomposed into eight weighted components (goal progress, adherence, sleep, activity, recovery, unsafe-action penalty, rapid-change penalty, instability penalty). All weights live in `configs/env.yaml`.
- **Horizon**: 60-day episodes by default (`episode_days` configurable: 30 quick / 60 medium / 90 final eval).
- **Discount**: `gamma = 0.99`.

## Repository structure

```
healthy-lifestyle-rl/
├── README.md                LICENSE                 .gitignore
├── pyproject.toml           requirements.txt
├── configs/                 env.yaml, dqn.yaml, ppo.yaml, tuning.yaml
├── src/lifestyle_rl/
│   ├── envs/                healthy_lifestyle_env.py
│   ├── agents/              baselines.py, dqn_agent.py, ppo_agent.py, replay_buffer.py
│   ├── rewards/             reward_functions.py
│   ├── safety/              safety_layer.py
│   ├── simulation/          user_profiles.py, transition_model.py
│   └── utils/               seeding.py, metrics.py, plotting.py
├── scripts/                 run_baselines.py, train_dqn.py, train_ppo.py,
│                            tune_bayesian.py, evaluate.py
├── results/                 plots/, metrics/, trained_models/
├── docs/                    decisions.md, technical-challenges.md, citations.md, capstone-report.md
└── tests/                   test_env.py, test_rewards.py, test_safety.py, test_training_smoke.py
```

## Installation

```bash
git clone <repo-url>
cd healthy-lifestyle-rl

python -m venv .venv
source .venv/bin/activate          # macOS / Linux
.venv\Scripts\activate             # Windows PowerShell

pip install -r requirements.txt
```

Python 3.10 or 3.11 is recommended.

## How to reproduce

```bash
# 1. sanity check
pytest

# 2. baselines (random + rule-based across all profiles)
python scripts/run_baselines.py

# 3. train the custom-PyTorch DQN agent
python scripts/train_dqn.py

# 4. train the Stable-Baselines3 PPO agent
python scripts/train_ppo.py

# 5. Bayesian hyperparameter search over DQN
python scripts/tune_bayesian.py

# 6. final evaluation: random vs rule-based vs DQN vs PPO across all profiles
python scripts/evaluate.py
```

Each script accepts CLI overrides — see `python scripts/<name>.py --help` for details.

## Results summary

Baselines run cleanly across all five profiles. The rule-based heuristic consistently outperforms the random policy (≈ 207 vs ≈ 178 mean episode reward on a 60-day horizon, 20-episode eval) and triggers essentially zero safety interventions, confirming that the safety layer correctly never has to clip a well-behaved policy. The random policy averages ≈ 3 safety-layer interventions per 60-day episode, demonstrating the safety layer is also being exercised. Full per-profile numbers are in `results/metrics/baselines_summary.csv` and `results/metrics/evaluation_summary.csv`.

DQN and PPO training scripts are fully implemented and tested for correctness via smoke tests; trained model artifacts are generated locally when the user has PyTorch installed (see `docs/technical-challenges.md` for the sandbox limitation that prevented PyTorch installation during the initial build).

## Web demo (in-browser)

> **Simulation only — not medical advice.** The web app runs the same toy simulator as the Python package. Nothing it shows is a recommendation for a real person, and the disclaimer stays pinned at the top of every page.

`web/` is a static, client-side React app built with Astryx (Meta's design system, neutral theme). Pick a simulated profile (goal, age, sex, height, weight, baseline steps and sleep, seed), run a 60-day episode, and compare the PPO agent with the rule-based baseline from `agents/baselines.py` on the same random draws.

What the page shows:

- **3D attribute objects.** One three.js object per profile input (react-three-fiber), driven by the values you set in the form, not by the simulated state.
- **60-day replay.** A Remotion Player replays the episode day by day. A switch flips between PPO and Rule-based. The scene shows the daily action, a safety-layer shield that lights up on each intervention, gauges, and a scrubber to jump to any day.
- **Results.** Charts of weight, sleep, steps and adherence, summary stats for both agents, and a day-by-day table of actions and safety interventions.

```mermaid
flowchart LR
    subgraph Python["Python (offline, this repo)"]
        T["scripts/train_ppo.py<br/>configs/ppo.yaml"] --> Z["ppo_model.zip"]
        Z --> X["scripts/export_onnx.py<br/>actor net to logits"]
        E["envs / simulation / safety / rewards"] --> F["scripts/export_parity_fixtures.py"]
        E --> V["scripts/export_video_episode.py"]
    end
    subgraph Browser["Browser (web/, static files)"]
        UI["React + Astryx UI<br/>profile form, charts, table"] --> ENV["Shared TypeScript env and sim<br/>NumPy PCG64 RNG port"]
        ENV -- "18-dim obs" --> ORT["onnxruntime-web<br/>policy.onnx"]
        ORT -- "argmax action" --> SAFE["Safety layer"]
        SAFE -- "clipped deltas" --> ENV
        ENV --> RB["Rule-based baseline<br/>same seed"]
        ENV --> RS["ReplayScene<br/>Remotion Player on the page"]
        UI --> OBJ["three.js attribute objects<br/>react-three-fiber"]
    end
    subgraph Video["Video (Remotion)"]
        EP["web/src/video/episode.json"] --> RS2["Same ReplayScene<br/>in the walkthrough video"]
        RS2 --> MP4["walkthrough.mp4"]
    end
    X -- "policy.onnx" --> ORT
    V -- "episode.json" --> EP
    F -- "parity.json" --> PT["vitest parity test"]
    PT -. "checks" .-> ENV
```

**How faithful is the port?** `web/src/sim/rng.ts` re-implements NumPy's `default_rng` (SeedSequence → PCG64 → ziggurat normal and Lemire bounded integers), so a seed in the browser produces the same random stream as in Python. `web/tests/parity.test.ts` replays 30 Python rollouts (5 personas × 3 seeds × scripted and rule-based actions) and checks every sampled profile, action, safety intervention, observation (float32) and reward component. Rewards match to within 1e-9; the only drift is a last-bit difference because NumPy's arm64 build fuses `loc + scale * z` into one FMA.

**Which agent ships?** PPO with `configs/ppo.yaml` (seed 0), retrained with the repo's own script. Re-evaluated with `scripts/evaluate.py` (20 episodes per persona, `results/metrics/evaluation_web_retrain.csv`): PPO 203.6 mean reward, DQN 197.0, high-entropy PPO 194.4, random 178.0. The rule-based baseline still scores highest (207.1), and the app says so. The ONNX export is checked against SB3's `predict(deterministic=True)` on 600 real observations (100% agreement). The policy was trained on the general-wellness persona only, so other goals and custom profiles are out of distribution.

### Run it locally

```bash
# 1. Retrain and export the policy (already committed as web/public/model/policy.onnx)
pip install -e ".[dev]" onnx onnxruntime onnxscript
python scripts/train_ppo.py --config configs/ppo.yaml --seed 0
python scripts/export_onnx.py

# 2. Regenerate the Python parity fixtures (after any env change)
python scripts/export_parity_fixtures.py

# 3. Test, develop, build
cd web
npm ci
npm test          # JS vs Python parity test and the UI tests (jsdom)
npm run dev       # http://localhost:5173
npm run build     # static site in web/dist
```

### Walkthrough video

The same `ReplayScene` that runs in the page is rendered by Remotion into a walkthrough video. `scripts/export_video_episode.py` regenerates `web/src/video/episode.json`, the recorded episode the video plays.

```bash
cd web
npm run video          # renders web/video-out/walkthrough.mp4
npm run video:studio   # opens Remotion Studio to preview and tweak
```

The first `npm run video` downloads Remotion's headless browser, so expect a one-time wait.

**Remotion licence:** Remotion is free for individuals; companies may need a paid licence (see https://www.remotion.dev/license). The page's Remotion Player prints a licence notice in the browser console; whether to silence it with the Player's `acknowledgeRemotionLicense` prop is the repository owner's call, so this repo leaves it unset.

### Deploy (free static hosting)

- **Vercel:** import the repo, set the root directory to `web`; Vite is auto-detected (build `npm run build`, output `dist`).
- **GitHub Pages:** enable *Settings → Pages → Source: GitHub Actions*, then run the `web` workflow manually with `deploy: true`. The build uses `BASE_PATH=/<repo>/` so assets resolve under the project path.

The page is fully static: no server, no tracking, and no data leaves the browser. The ONNX Runtime WebAssembly file is about 12 MB (about 3 MB compressed) and is fetched once on load.

**Embedding:** the app accepts `?goal=<persona>&seed=<n>&autorun=1&embed=1`. `embed=1` hides the header and the "How it works" block but keeps the disclaimer and the full experience (3D objects, replay and charts), which suits an `<iframe>` on a portfolio page.

![Web demo: 3D attribute objects, 60-day replay and charts](docs/web/redesign-desktop.png)

## Documentation

- [`docs/decisions.md`](docs/decisions.md) — what was implemented, what was rejected, and why.
- [`docs/technical-challenges.md`](docs/technical-challenges.md) — bugs, instability, unresolved issues.
- [`docs/citations.md`](docs/citations.md) — papers, libraries, and people that informed the project.
- [`docs/capstone-report.md`](docs/capstone-report.md) — the full V3 report with abstract, methods, and results.

## Citations & acknowledgments

This repository was built as part of EECS 590 (Reinforcement Learning). It draws on:

- Sutton & Barto, *Reinforcement Learning: An Introduction*, 2nd ed.
- Mnih et al., "Human-level control through deep reinforcement learning," *Nature* 518 (2015) — DQN.
- Schulman et al., "Proximal Policy Optimization Algorithms," 2017 — PPO.
- Brockman et al., *OpenAI Gym*, arXiv:1606.01540 (2016); Towers et al., *Gymnasium*, arXiv:2407.17032 (2023).
- Raffin et al., *Stable-Baselines3*, JMLR 22(268), 2021.
- Akiba et al., *Optuna: A Next-generation Hyperparameter Optimization Framework*.

Full BibTeX-style citations are in [`docs/citations.md`](docs/citations.md).

## Tools / chatbot disclosure

Class collaboration: course lectures (Slides 1-6) and the project prompt provided by the instructor.

AI assistance: Anthropic's Claude was used as a pair-programming and drafting assistant during construction of this repository, including for boilerplate scaffolding (config YAML, package `__init__.py` layouts), draft text in `docs/`, and refactoring suggestions. All architectural and algorithmic decisions (single-agent framing, choice to use SB3 for PPO and custom PyTorch for DQN, safety-layer design, profile library, rejection of multi-agent / robotics methods) are the author's. Any code suggested by the assistant was reviewed, edited, and tested by the author.

## License

MIT — see [LICENSE](LICENSE).
