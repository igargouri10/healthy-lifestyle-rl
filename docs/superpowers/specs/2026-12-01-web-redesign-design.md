# Web demo redesign: Astryx + 3D objects + Remotion replay

Date: 2026-12-01
Status: approved by owner 2026-12-01
Applies to: `web/` (the static demo deployed at https://igargouri10.github.io/healthy-lifestyle-rl/)

## Intent and the why

The demo works, but it reads like an internal tool. The owner is job-hunting (data analyst / data engineer / software engineer roles), and the demo sits on their portfolio next to a three.js hero, with a 45-second recorded walkthrough per project.

The redesign has two jobs, in the owner's words:

1. **Get recruiters to stay on the page longer.**
2. **Give the 45-second video a stronger look.**

Everything visual must be *about the project*: nutrition, sleep, activity, body metrics, an RL agent, and a safety layer. A first idea (generic toy bricks) was rejected as off-topic. Decoration that does not explain the simulation is a failure.

## Goals

- Every profile attribute gets its own on-topic 3D object that reacts as the value changes (approved in mockup `attribute-objects.html`):

  | Attribute | Control | 3D object and reaction |
  |---|---|---|
  | Age (18–70) | Slider | Calendar; page flips to the new number |
  | Sex (BMR formula) | SegmentedControl Female / Male | Two body figures; selected one turns to face the viewer |
  | Height (150–200 cm) | Slider | Person standing next to a ruler; person scales in height |
  | Weight (45–130 kg) | Slider | Bathroom scale; dial needle rotates |
  | Goal (5 personas) | SegmentedControl or Select | Target; arrow lands at a goal-specific spot |
  | Daily steps (2,000–14,000) | Slider | Footprints walking on a floor; pace follows the value |
  | Sleep (5.5–9 h) | Slider | Moon rising over a hill; height follows the value |
  | Random seed (0–999,999) | Button "Roll a new seed" + numeric input | Die rolls in 3D |

  Goal labels must cover all five personas the env supports: maintenance, general wellness, activity consistency, gradual weight management, performance support. The mockup showed three; the build shows five.

- A **60-day replay** is the centrepiece of the results (approved in mockup `results-replay.html`):
  - Stage: a "PPO" chip (the agent) sends an action token toward a person figure each day. When the safety layer intervenes that day, a red shield pops up, the token is knocked away, and a caption names the clipped component in plain words (e.g. "would push calories below the floor").
  - "Today's state" gauges: adherence ring, recovery heart, weight scale needle, sleep moon.
  - Scrubber with 60 day cells: changed-target / held / clipped, with play/pause and click-to-seek, keyboard accessible.
  - It is driven by the real rollout data (PPO policy via ONNX), not illustrative data.
- The four line charts (weight, sleep, steps, adherence; PPO vs rule-based), the stats row, and the day-by-day table stay, restyled with Astryx.
- A **Remotion composition** reuses the replay scene and the attribute objects to render the 45-second walkthrough as an MP4 (1920×1080, 30 fps) the owner can upload to their portfolio.
- The disclaimer "Simulation only — not medical advice." stays pinned at the top of every view, including `?embed=1`, and appears on the video's first and last frames.

## Non-goals

- No change to the RL code, the Python package, the TS simulator (`web/src/sim/`), the parity test, or the exported model. The redesign is presentation only.
- No backend, accounts, analytics or tracking.
- No sound design in this round.

## Anti-goals (fail even if it "works")

- Off-topic decoration (toy bricks, generic shapes) that doesn't explain the simulation.
- The disclaimer becoming less visible than today.
- Overstating results. The rule-based baseline still beats PPO on average (207.1 vs 203.6). The honest note stays, and the replay must never imply that PPO "wins" when it doesn't.
- A slow first paint that hides the demo: a recruiter must see the title, the disclaimer and the controls in under ~2 s on a normal connection. Heavy pieces (three.js, onnxruntime wasm, Remotion player) load after first paint.
- Motion that ignores `prefers-reduced-motion`.
- Imitating any real brand's look (no LEGO-style bricks, no copied product UI).

## Constraints

- Static hosting only: GitHub Pages (current), via the manual `web.yml` workflow. The build must keep working with `BASE_PATH=/healthy-lifestyle-rl/`.
- Embed mode (`?embed=1&autorun=1&goal=…&seed=…`) keeps working, since the portfolio iframe depends on it.
- Inference stays on onnxruntime-web, single-threaded (no cross-origin isolation on Pages).
- Phone width (375 px) must work with no horizontal scroll. 3D scenes may simplify on small screens.
- Owner rules: work on branch `web-redesign`, open a PR, never push to `main`, no secrets, deploy only after the owner merges.
- Licences: Astryx is MIT; Remotion is free for individuals (the owner's case); three.js MIT; the icon library must be permissive (Lucide is ISC).

## Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| **A. React page with Remotion player inside, plus an MP4 rendered from the same components** | React rewrite of the UI layer (~150 kB more JS gzipped); one set of scene components serves page and video | **Picked by owner.** Page and video look identical, and the scrubbable replay is what holds recruiters. |
| B. Keep the vanilla TS page; Remotion only renders the video | Lighter page, but every animation is built twice and video drifts from the site | Rejected |
| C. Remotion player on the page, no rendered video | Video still screen-recorded; misses goal 2 | Rejected |

Visual direction: toy bricks (three variants) were mocked and **rejected as off-topic**; on-topic 3D objects per attribute were **approved**. Theme: Astryx **neutral, light** was picked over the portfolio navy.

## Decided by the owner

- Approach A (React + Remotion player + rendered MP4).
- Astryx (Meta's design system, `@astryxdesign/*`) is the UI layer, used through the installed Astryx skill and the `astryx` CLI workflow (start from a template, read component docs, no raw div/span or hardcoded hex/px in Astryx pages, tokens instead).
- On-topic 3D objects for each attribute, as in the mockup.
- Theme: Astryx neutral (light).
- The 60-day replay is the centrepiece for both the page and the video.
- **Embed (`?embed=1`) shows the full experience:** 3D attribute objects, replay, charts. Heavy parts load after first paint. Design for an iframe about 1,100 px tall and from 375 px wide upward.
- **The replay has a PPO / Rule-based switch.** Both policies get the full stage animation from the same seed. The agent chip relabels ("PPO" or "RULES"), and the scrubber and gauges switch to that policy's days. The switch keeps the current day. The rule-based chip has its own look (e.g. a clipboard or checklist object instead of a chip) so viewers can tell which policy they're watching.

## Builder's calls (made by the designer, owner can override)

- **Stack:** React 19, `@astryxdesign/core` + `@astryxdesign/cli` + `@astryxdesign/theme-neutral`, pinned to the same exact version (0.7.17 at time of writing), StyleX via its Vite plugin. Start from the Astryx `dashboard` page template (`astryx build` recommended it).
- **3D:** three.js through `@react-three/fiber`, with `@remotion/three` for the video so the same scene components render in both. Objects are built procedurally from primitives (boxes, cylinders, toruses, extruded shapes); no external model files.
- **Icons:** build an Astryx icon set from Lucide (`astryx experimental icon` workflow) for attribute and state icons (calendar, user, ruler, scale, target, footprints, moon, dice, shield, heart, cpu/brain).
- **Charts:** keep the existing hand-rolled SVG charts' behaviour (shared crosshair, legend, tooltip, table fallback). Port them to React and colour them from Astryx tokens via `useTheme`. Don't swap in a chart library unless the template forces one.
- **Video storyboard (45 s):**
  1. 0–4 s: title card, disclaimer, one line: "A PPO agent plans 60 days of lifestyle targets. A safety layer keeps it honest."
  2. 4–14 s: the attribute objects animate in one after another while a profile is filled in.
  3. 14–32 s: replay highlights. 14–26 s PPO at speed, slowing on 1–2 shield (safety clip) days. 26–32 s the switch flips to Rule-based for the same days, so both policies are seen.
  4. 32–40 s: charts draw in, PPO vs rule-based, with the honest result line.
  5. 40–45 s: end card with the live URL and GitHub link; disclaimer.
- **Video data:** a fixed persona and seed with at least one safety intervention, picked by scanning seeds with the real policy and saved as a JSON fixture, so the video is reproducible.
- **Rendering:** a `npm run video` script with `@remotion/cli`. It downloads Remotion's headless browser on first run, so ask the owner before the first render. Output goes to `web/video-out/` (gitignored). The MP4 is not committed; it is attached to the PR or handed to the owner.
- **Loading:** the form and disclaimer render first; the 3D canvas, ORT and the Remotion player load lazily. One shared WebGL canvas is preferred over eight separate canvases, to avoid hitting browser WebGL context limits.
- **Reduced motion:** 3D objects show a static pose, replay steps without tweens, and autoplay is off.

- **Approved mockups are canonical** and live in `docs/superpowers/specs/mockups/` (`attribute-objects.html`, `results-replay.html`). Port their layout and behaviour; geometry can improve, but layout should not drift.
- **Object placement:** each 3D object sits inside its attribute's card, above the control, as in the mockup. Render all of them through one shared WebGL canvas using per-card viewports (`@react-three/drei` `View`). At 375 px the cards go to two columns and the objects shrink. No separate single focused stage.
- **Astryx availability (verified 2026-12-01 in a scratch project):** `@astryxdesign/core@0.7.17` ships `Slider`, `SegmentedControl`, `Card`, `Table`, `Icon`, motion tokens, `useAnimator`, `useEntryAnimation`, and `useTheme`, so the SVG charts and three.js materials can read token values. `astryx build` recommends the `dashboard` page template, which needs `recharts` and `@heroicons/react` as template dependencies. Step 0 of the plan is installing Astryx in `web/` and running `astryx init`.
- **Replay data:** extend `web/src/rollout.ts` (outside `src/sim/`) as needed: per-day action, clipped components and intervention flags already exist. Map the clipped-component ids (`calorie_floor`, `low_recovery_block`, …) to plain-language captions in a UI-side table. `web/src/sim/` stays untouched, so the parity test scope does not change.
- **Replay playback on the page:** after Run, autoplay once at about 8 s for all 60 days, pausing about 1 s on each safety-clip day. Then it stops on day 60 with the scrubber live. Autoplay is off under reduced motion.
- **Video persona:** general wellness (the persona the agent was trained on, so it's in distribution). Pick the first seed in 0–999 where PPO has at least one safety intervention. The video's profile-fill scene shows that persona's real values.

## Done means

- PR from `web-redesign` with the redesigned app, the parity test still passing (35/35), `tsc` and `vite build` clean, screenshots (desktop and 375 px), and the rendered MP4 (or a note that rendering awaits the owner's OK).
- Lighthouse performance on the built page is not worse than today by more than a small margin, and first paint shows title + disclaimer + controls.
- Embed mode and `BASE_PATH` deploy verified locally.
- Nothing deployed until the owner merges.

## Left to the builder

File layout inside `web/src`, component boundaries, exact 3D geometry and easing curves, scene camera placement, scrubber speed, and test strategy for the new UI (the parity test already covers the simulator).
