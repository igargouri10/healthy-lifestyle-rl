# Web Demo Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the `web/` demo UI in React 19 + Astryx (neutral, light). Every profile attribute gets an on-topic 3D object. The centrepiece is a Remotion-driven 60-day replay with a PPO / Rule-based switch, and the same scenes render a 45-second MP4.

**Architecture:** Everything under `web/src/sim/` and `web/src/policy/` is untouched; the new UI calls `runEpisode` from `web/src/rollout.ts`. 3D objects are pure `@react-three/fiber` components whose pose is a function of a `value` prop. The page renders them in one shared `<Canvas>` through drei `<View>` regions and smooths values with a hook. Remotion renders the same components inside `@remotion/three` `<ThreeCanvas>`, driving values from `useCurrentFrame()`. The replay is a Remotion composition shown with `@remotion/player` on the page. A pure timeline model maps days to frames, so the page scrubber and the video agree.

**Tech Stack:** React 19, `@astryxdesign/core` / `@astryxdesign/cli` / `@astryxdesign/theme-neutral` 0.7.17 (plain-CSS path), three 0.187.0, `@react-three/fiber` 9.8.2, `@react-three/drei` 10.7.9, `remotion` / `@remotion/player` / `@remotion/three` / `@remotion/cli` 4.0.548, `lucide-react` 1.85.0, Vite 6, Vitest 3 + jsdom + Testing Library, onnxruntime-web 1.23.2 (existing).

**Spec:** `docs/superpowers/specs/2026-12-01-web-redesign-design.md` (mockups in `docs/superpowers/specs/mockups/`).

## Global Constraints

- Branch `web-redesign`. Never push to `main`. Open a PR. No deploy until the owner merges.
- `web/src/sim/**` and `web/src/policy/**` are not modified. `npm test` keeps the 35 parity tests passing.
- Astryx packages are pinned to the exact same version: `"@astryxdesign/core": "0.7.17"` and `"@astryxdesign/cli": "0.7.17"` (no `^`/`~`). Follow the Astryx skill workflow: scaffold from `npx astryx template dashboard`, read `npx astryx component <Name>` before using a component, and use no raw `<div>`/`<span>` or hardcoded hex/px in Astryx page code (use components and tokens). Three.js materials and SVG charts read colours through `useTheme()`.
- Remotion packages are pinned to the exact same version, `4.0.548`.
- Disclaimer copy, verbatim: **"Simulation only — not medical advice."** It is pinned at the top of every view, including `?embed=1`, and appears on the first and last frames of the video.
- Honest result line, verbatim numbers: "Across 20 evaluation episodes per persona, PPO averages 203.6 reward versus 207.1 for the rule-based baseline (DQN 197.0, random 178.0)."
- Goal options cover all five personas: maintenance, general_wellness, activity_consistency, gradual_management, performance_support.
- Attribute ranges: age 18–70, height 150–200 cm, weight 45–130 kg (step 0.5), steps 2,000–14,000 (step 100), sleep 5.5–9 h (step 0.1), seed 0–999,999.
- URL params: `goal`, `seed`, `autorun=1`, `embed=1`. Embed shows the full experience (3D, replay, charts) and hides the masthead and "How it works". Target iframe ≈1,100 px tall, ≥375 px wide.
- First paint shows title, disclaimer and controls before three.js, ORT or Remotion load (lazy `import()`).
- `prefers-reduced-motion: reduce` means static 3D poses, no replay autoplay, and no tweens.
- Build works with `BASE_PATH=/healthy-lifestyle-rl/`. No horizontal scroll at 375 px.
- No LEGO-style bricks and no imitation of other brands.
- Spec deviation (builder's call): the spec said "build an Astryx icon set from Lucide". The Astryx icon-set feature is marked experimental and can change in any patch release, so this plan uses `lucide-react` icons directly as `ReactNode`s in Astryx `icon` props. That gives the same visual result with no dependency on the experimental API.

## Review Focus

1. **WebGL unavailable or context lost** (old laptop, blocked GPU, iframe limits). The page must still work: each card shows its Lucide icon and value in place of the 3D object, and the replay falls back to a 2D stage. Owner: Task 4.
2. **Bad URL params** (`goal=foo`, `seed=-5`, `seed=1e9`, `seed=abc`). Fall back to `general_wellness` / seed 0 / clamped values, with no crash. Owner: Task 2.
3. **Changing inputs or pressing Run again while a replay plays.** The old episode must never overwrite the new one: the result is tagged with a run id and stale results are dropped. The player resets to day 1. Owner: Task 6.
4. **Model fails to load** (offline, 404 under the wrong `BASE_PATH`). The controls and 3D still work, Run is disabled, and a readable error shows. Owner: Task 6.
5. **Switching PPO ↔ Rule-based mid-replay.** It keeps the current day, the scrubber shows that policy's clip marks, and the gauges show that policy's values. Owner: Task 5.

---

### Task 1: React + Astryx app shell with pinned disclaimer

**Files:**
- Modify: `web/package.json`, `web/vite.config.ts`, `web/tsconfig.json`, `web/index.html`
- Create: `web/src/App.tsx`, `web/src/main.tsx`, `web/src/globals.css`, `web/src/ui/Disclaimer.tsx`, `web/src/ui/Masthead.tsx`, `web/tests/ui/app.test.tsx`, `web/tests/setup.ts`
- Delete: `web/src/main.ts`, `web/src/style.css`, `web/src/charts.ts` (logic re-homed in Task 7)
- Scaffold: `npx astryx template dashboard --type page web/src/pages/Dashboard.tsx` (then replace its content in later tasks; keep its frame, gap and padding)

**Interfaces:**
- Produces: `<App params={AppParams} />`, where `AppParams` comes from Task 2 (stub as `{ embed: boolean }` until Task 2 lands); `<Disclaimer />` renders the verbatim copy in an element with `role="note"`.

- [ ] **Step 1: Install and init.** In `web/`: `npm i react@19 react-dom@19 @astryxdesign/core@0.7.17 @astryxdesign/theme-neutral@0.7.17 @stylexjs/stylex lucide-react@1.85.0` and `npm i -D @astryxdesign/cli@0.7.17 @vitejs/plugin-react@6.3.0 @types/react @types/react-dom jsdom @testing-library/react@16.3.3 @testing-library/jest-dom`. Remove `^` from the two Astryx entries. Run `npx astryx init` and keep the AGENTS.md it writes. Then `npx astryx doctor`. Expected: no errors.
- [ ] **Step 2: Failing test** `tests/ui/app.test.tsx`:
  - `it("always shows the disclaimer")`: render `<App params={{embed:false}} />`, then `getByRole("note")` has text `Simulation only — not medical advice.`
  - `it("embed hides masthead but keeps disclaimer")`: with `embed:true`, `queryByRole("heading",{name:"Healthy Lifestyle RL"})` is null and `getByRole("note")` exists.
- [ ] **Step 3: Run** `npx vitest run tests/ui/app.test.tsx`. Expected: FAIL (App not found).
- [ ] **Step 4: Implement.** `globals.css` uses the Astryx plain-CSS imports (reset, astryx, theme-neutral) plus the Archivo-free default font. Vite config adds `@vitejs/plugin-react`. Vitest uses `environment: "jsdom"` for `tests/ui/**` and `node` for `tests/parity.test.ts` (use `environmentMatchGlobs` or per-file `// @vitest-environment`). Wrap the app in Astryx `<Theme>` per `astryx init` output. `Disclaimer` is sticky top.
- [ ] **Step 5: Run** `npm test`. Expected: parity 35/35 plus the 2 new tests pass. Run `npm run build`. Expected: success.
- [ ] **Step 6: Commit** `feat(web): React + Astryx shell with pinned disclaimer`.

### Task 2: Profile model and URL params

**Files:**
- Create: `web/src/state/profile.ts`, `web/tests/ui/profile.test.ts`

**Interfaces:**
- Consumes: `PROFILE_LIBRARY`, `GoalType`, `UserProfile` from `src/sim/profiles.ts`.
- Produces:
  - `interface AppParams { goal: GoalType; seed: number; autorun: boolean; embed: boolean }`
  - `parseParams(search: string): AppParams`
  - `profileFromPersona(goal: GoalType): UserProfile` (name `"custom"`)
  - `clampProfile(p: UserProfile): UserProfile` (applies the Global Constraints ranges; integer age/steps)
  - `ATTRIBUTE_RANGES` (record of min/max/step per attribute)

- [ ] **Step 1: Failing tests:**
  - `parseParams("?goal=foo&seed=-5")` returns `{goal:"general_wellness", seed:0, autorun:false, embed:false}`.
  - `parseParams("?seed=1e9")` returns seed `999999`. `parseParams("?seed=abc")` returns seed 0.
  - `parseParams("?goal=gradual_management&seed=42&autorun=1&embed=1")` returns all four set.
  - `profileFromPersona("gradual_management")` returns age 47, `sexCode` 0, height 170, weight 82, steps 5000, sleep 7.0.
  - `clampProfile({...,age:12.7, sleepBaselineH:11})` returns age 18, sleep 9.
- [ ] **Step 2: Run, expect FAIL. Step 3: implement. Step 4: run, expect PASS.**
- [ ] **Step 5: Commit** `feat(web): profile model and URL param parsing`.

### Task 3: Pure pose functions for all 3D objects

**Files:**
- Create: `web/src/three/poses.ts`, `web/tests/ui/poses.test.ts`

**Interfaces:**
- Produces pure functions (radians/metres in three.js units; all clamp their input to the attribute range):
  - `calendarFlip(prevAge: number, age: number, t: number): number`: page rotation about X, 0 to −π/2 to 0 over t∈[0,1].
  - `figureTurn(selected: boolean, t: number): { rotY: number; scale: number }`: selected ends at `{0, 1.08}`, unselected at `{π/3, 0.9}`.
  - `personHeight(heightCm: number): number`: linear 1.5 at 150 cm to 2.0 at 200 cm.
  - `needleAngle(weightKg: number): number`: linear −110° at 45 kg to +110° at 130 kg, in radians.
  - `arrowTarget(goal: GoalType): [number, number]`: a distinct ring offset per goal (5 distinct points).
  - `stepPace(steps: number): number`: footprint cycle seconds, 3.6 s at 2,000 to 0.8 s at 14,000.
  - `moonHeight(sleepH: number): number`: 0.1 at 5.5 h to 1.0 at 9 h.
  - `dieFace(seed: number): { rotX: number; rotY: number }`: deterministic face for `seed % 6`.
  - `gaugeRing(adherence: number): number`: fill fraction 0–1. `heartScale(recovery: number): number`: 0.7 + 0.5·r.
- [ ] **Step 1: Failing tests** pin every endpoint above. Also: `needleAngle(87.5)` ≈ 0. `arrowTarget` returns 5 distinct pairs. `dieFace(7)` deep-equals `dieFace(1)`. Every function clamps out-of-range input (e.g. `needleAngle(500) === needleAngle(130)`).
- [ ] **Step 2: Run, FAIL. Step 3: implement. Step 4: run, PASS.**
- [ ] **Step 5: Commit** `feat(web): pure pose functions for 3D objects`.

### Task 4: 3D object components, shared canvas, attribute cards

**Files:**
- Create: `web/src/three/objects/{Calendar,Figures,HeightRuler,Scale,Target,Footprints,MoonSky,Die,AgentChip,Clipboard,Shield,Person}.tsx`, `web/src/three/useSmoothed.ts`, `web/src/three/SharedCanvas.tsx`, `web/src/three/webgl.ts`, `web/src/ui/AttributeCard.tsx`, `web/src/ui/ProfilePanel.tsx`, `web/tests/ui/profilePanel.test.tsx`
- Install: `three@0.187.0 @react-three/fiber@9.8.2 @react-three/drei@10.7.9`, `-D @types/three`

**Interfaces:**
- Consumes: Task 2 `ATTRIBUTE_RANGES`, `clampProfile`; Task 3 pose functions.
- Produces:
  - Each object is `(props: { value: number | string | boolean; t?: number; colors: ObjectColors }) => JSX`. It is pure: same props, same pose. It has no `useFrame` of its own.
  - `useSmoothed(target: number, opts?: { stiffness?: number }): number`: a spring for page use. Under reduced motion it returns the target immediately.
  - `hasWebGL(): boolean`
  - `<SharedCanvas>` renders one `<Canvas>` fixed behind the page with drei `<View.Port />`.
  - `<ProfilePanel profile seed onChange(profile) onSeedChange(seed) />`, with 8 `<AttributeCard icon label valueText control object />`.
  - `ObjectColors` comes from `useTheme()` tokens.

- [ ] **Step 1: Failing test** `profilePanel.test.tsx` (jsdom, WebGL absent):
  - It renders 8 cards labelled Age, Sex, Height, Weight, Goal, Daily steps, Sleep, Random seed.
  - The Goal `Selector` lists all 5 personas.
  - Changing the Weight slider to 90 calls `onChange` with `initialWeightKg: 90`.
  - "Roll a new seed" calls `onSeedChange` with an integer in 0–999,999.
  - With `hasWebGL()` mocked false, each card shows its Lucide icon in place of a canvas view (Review Focus 1).
- [ ] **Step 2: Run, FAIL.**
- [ ] **Step 3: Implement.**
  - Controls: Astryx `Slider` (`valueDisplay="text"`, `formatValue` with units), `SegmentedControl` for Sex, `Selector` for Goal, and `Button` for the seed roll beside a numeric field. Read each with `npx astryx component <Name>` first.
  - Objects: procedural geometry only, matching the mockup `docs/superpowers/specs/mockups/attribute-objects.html`.
  - Lazy-load `SharedCanvas` and the objects with `React.lazy` after first paint. Listen for `webglcontextlost` and switch to the icon fallback.
- [ ] **Step 4: Run** `npm test`. Expected: PASS. Then run the dev server and verify in the browser that all 8 objects react to their controls, with no console errors, and that there's no horizontal scroll at 375 px.
- [ ] **Step 5: Commit** `feat(web): 3D attribute objects in Astryx cards`.

### Task 5: Replay timeline model and captions

**Files:**
- Create: `web/src/replay/timeline.ts`, `web/src/replay/captions.ts`, `web/src/replay/state.ts`, `web/tests/ui/replay.test.ts`

**Interfaces:**
- Consumes: `DayRecord` and `EpisodeResult` from `src/rollout.ts`.
- Produces:
  - `FPS = 30`
  - `buildTimeline(days: DayRecord[], o: { framesPerDay: number; clipHoldFrames: number }): { startFrame: number[]; durationInFrames: number }`
  - `frameToDay(tl, frame): number` (0-based, clamped)
  - `dayToFrame(tl, day): number`
  - `PAGE_TIMING = { framesPerDay: 4, clipHoldFrames: 30 }`, which plays 60 days in about 8 s plus about 1 s per clip day
  - `captionFor(day: DayRecord): string`
  - `type Policy = "ppo" | "rule"`
  - `replayReducer(state: { policy: Policy; day: number }, action: { type: "switch"; policy: Policy } | { type: "seek"; day: number }): state`
- [ ] **Step 1: Failing tests:**
  - For 60 days with clip days {9, 27}: `durationInFrames === 60*4 + 2*30`. `dayToFrame(tl, 10) === 10*4 + 30`. `frameToDay(tl, dayToFrame(tl, d)) === d` for every d.
  - `captionFor` with `clipped:["calorie_floor"]` returns `"Safety layer clipped it: this would push the calorie target below the safe floor."` Every id from `safety.ts` (`calorie_delta, calorie_floor, calorie_ceiling, sleep_floor, sleep_ceiling, step_increase, step_floor, protein_floor, protein_ceiling, low_recovery_block`) maps to a non-generic sentence. Action 0 without a clip returns `"Holds steady: no target changes today."`
  - `replayReducer({policy:"ppo",day:23},{type:"switch",policy:"rule"})` returns `{policy:"rule",day:23}` (Review Focus 5). `seek` clamps to 0–59.
- [ ] **Step 2: Run, FAIL. Step 3: implement. Step 4: run, PASS.**
- [ ] **Step 5: Commit** `feat(web): replay timeline, captions and switch state`.

### Task 6: Replay composition, player, switch, scrubber, gauges, and the Run flow

**Files:**
- Create: `web/src/replay/ReplayScene.tsx` (Remotion component: stage + gauges for one policy), `web/src/replay/ReplayPlayer.tsx`, `web/src/replay/Scrubber.tsx`, `web/src/state/useRun.ts`, `web/tests/ui/useRun.test.tsx`
- Modify: `web/src/App.tsx`
- Install: `remotion@4.0.548 @remotion/player@4.0.548 @remotion/three@4.0.548`

**Interfaces:**
- Consumes: Task 4 objects (`AgentChip`, `Clipboard`, `Shield`, `Person`, gauge objects), Task 5 timeline, captions and reducer, `runEpisode` from `src/rollout.ts`, `OnnxPolicy` from `src/policy/onnxPolicy.ts`.
- Produces:
  - `<ReplayScene episodes={{ppo, rule}} policy={Policy} />`: reads `useCurrentFrame()`, derives the day via `frameToDay`, and renders the stage in `<ThreeCanvas>` plus the 2D gauges and caption.
  - `useRun(): { status: "loading-model" | "ready" | "running" | "done" | "error"; error?: string; result?: { runId: number; ppo: EpisodeResult; rule: EpisodeResult }; run(profile, seed): void }`
- [ ] **Step 1: Failing tests** `useRun.test.tsx` (OnnxPolicy mocked):
  - Two `run()` calls in a row: only the second run's result is kept (`runId` increments; the stale one is dropped) (Review Focus 3).
  - `OnnxPolicy.load` rejecting gives `status:"error"` with a readable message, and `run` is a no-op (Review Focus 4).
- [ ] **Step 2: Run, FAIL. Step 3: implement.**
  - The player uses `compositionWidth=1280`, `compositionHeight=720`, and `durationInFrames` from `buildTimeline(..., PAGE_TIMING)`. It autoplays once after Run unless reduced motion is set.
  - The scrubber is 60 cells (changed / held / clipped) built from Astryx primitives. It is keyboard-operable (arrow keys) and calls `playerRef.seekTo(dayToFrame(...))`.
  - The PPO / Rule-based switch is a `SegmentedControl` wired to `replayReducer`.
  - The rule-based agent renders `Clipboard` instead of `AgentChip`. Match `docs/superpowers/specs/mockups/results-replay.html`.
  - New input or Run resets the player to frame 0.
- [ ] **Step 4: Run** `npm test`. Expected: PASS. Browser checks, with no console errors:
  - Autoplay runs and pauses on clip days.
  - Switching policy keeps the day.
  - `?autorun=1&goal=gradual_management&seed=0` plays.
- [ ] **Step 5: Commit** `feat(web): Remotion replay with PPO/Rule-based switch`.

### Task 7: Stats, charts and table in Astryx

**Files:**
- Create: `web/src/results/stats.ts`, `web/src/results/StatsRow.tsx`, `web/src/results/LineChart.tsx`, `web/src/results/ChartGrid.tsx`, `web/src/results/DayTable.tsx`, `web/src/ui/About.tsx`, `web/tests/ui/results.test.tsx`

**Interfaces:**
- Consumes: `EpisodeResult`, Task 5 `Policy`.
- Produces:
  - `summarize(r: EpisodeResult): { totalReward: number; interventions: number; weightChangeKg: number; meanAdherence: number }`
  - `<ChartGrid ppo rule />`: four charts (weight, sleep, steps, adherence) with a shared crosshair and tooltip, behaviour ported from the deleted `charts.ts`. Colours come from `useTheme()`.
  - `<DayTable ppo rule />`: an Astryx `Table`, 60 rows.
  - `<About />` contains the honest result line verbatim.
- [ ] **Step 1: Failing tests:**
  - `summarize` on a 3-day fixture returns the exact sums and means.
  - `DayTable` renders 60 body rows for a 60-day fixture.
  - `About` text includes `PPO averages 203.6 reward versus 207.1`.
  - `ChartGrid` renders 4 `role="img"` charts with aria-labels naming the metric.
- [ ] **Step 2: Run, FAIL. Step 3: implement. Step 4: run, PASS.** Then a browser check: the crosshair syncs across the 4 charts.
- [ ] **Step 5: Commit** `feat(web): stats, charts and table on Astryx`.

### Task 8: Video episode fixture and 45-second Remotion walkthrough

**Files:**
- Create: `scripts/export_video_episode.py`, `web/src/video/episode.json` (generated), `web/src/video/Root.tsx`, `web/src/video/index.ts`, `web/src/video/Walkthrough.tsx`, `web/src/video/storyboard.ts`, `web/remotion.config.ts`, `web/tests/ui/video.test.ts`
- Modify: `web/package.json` (scripts `"video": "remotion render src/video/index.ts Walkthrough video-out/walkthrough.mp4"` and `"video:studio": "remotion studio src/video/index.ts"`), `.gitignore` (`web/video-out/`)
- Install: `-D @remotion/cli@4.0.548`

**Interfaces:**
- Consumes: Task 4 objects, Task 6 `ReplayScene`, Task 7 `ChartGrid`.
- Produces:
  - `episode.json` in the form `{ persona: "general_wellness", seed: number, profile: UserProfile-shaped, ppo: EpisodeResult, rule: EpisodeResult }`.
  - `STORYBOARD = [{id:"title",from:0,to:4},{id:"profile",from:4,to:14},{id:"ppo",from:14,to:26},{id:"rule",from:26,to:32},{id:"charts",from:32,to:40},{id:"end",from:40,to:45}]` (seconds).
  - `sceneAt(frame: number, fps = 30): string`
  - Composition `Walkthrough` at 1920×1080, 30 fps, 1350 frames.
- [ ] **Step 1: Write `export_video_episode.py`.**
  - Use the Python env with `options={"profile_name":"general_wellness","jitter_profile":False}`, which equals the web's `profileFromPersona` profile.
  - Find the first seed in 0–999 where PPO (`results/trained_models/ppo_model.zip`, deterministic) has at least 1 safety intervention.
  - Write both policies' 60 `DayRecord`s with the field names from `web/src/rollout.ts`.
  - If no seed in range has one, exit non-zero with that message.
- [ ] **Step 2: Run** `.venv/bin/python scripts/export_video_episode.py`. Expected: prints the chosen seed and writes `web/src/video/episode.json`.
- [ ] **Step 3: Failing tests** `video.test.ts`:
  - `episode.json` has 60 days per policy, `ppo.interventions >= 1`, and persona `general_wellness`.
  - `sceneAt(0)==="title"`, `sceneAt(30*14)==="ppo"`, `sceneAt(30*26)==="rule"`, `sceneAt(1349)==="end"`.
  - The title and end scenes include the verbatim disclaimer (render with Remotion's `<Thumbnail>` or test the scene component's text in jsdom).
  - The charts scene includes the honest result line.
- [ ] **Step 4: Run, FAIL. Step 5: implement** the scenes per the spec storyboard, reusing the page components. **Step 6: run, PASS.**
- [ ] **Step 7: STOP and ask the owner** before the first `npm run video`: it downloads Remotion's headless browser (about 100 MB). On a yes, render, check `video-out/walkthrough.mp4` is 45 s at 1920×1080, and view a few frames.
- [ ] **Step 8: Commit** `feat(web): 45-second Remotion walkthrough from shared scenes` (the MP4 is not committed).

### Task 9: Docs, screenshots, embed/base-path verification, PR

**Files:**
- Modify: `README.md` (Web demo section: new stack, the Mermaid diagram updated with React/Astryx/Remotion/three nodes, `npm run video`), `.github/workflows/web.yml` (no change expected; confirm `npm ci` works with the new lockfile)
- Create: `docs/web/redesign-desktop.png`, `docs/web/redesign-embed.png`, `docs/web/redesign-mobile.png`

- [ ] **Step 1:** `npm test && npm run build && BASE_PATH=/healthy-lifestyle-rl/ npm run build`. Expected: all pass. Grep `dist/index.html` for `/healthy-lifestyle-rl/assets/`.
- [ ] **Step 2: Browser checks** on the built site:
  - First paint shows title, disclaimer and controls before the 3D canvas or ORT requests finish (network panel order).
  - Embed at 1100 px tall and at 375 px wide: no horizontal scroll, disclaimer visible.
  - Reduced motion (emulate): no autoplay.
  - WebGL disabled: icon fallbacks show. Lighthouse performance (Chrome DevTools, mobile preset) on `main` build vs this build; record both numbers.
- [ ] **Step 3:** Capture the 3 screenshots (for mobile, use the browser pane at 375 px, not headless Chrome, which clamps width).
- [ ] **Step 4: Commit, push `web-redesign`, open the PR.** The body covers: what changed, the screenshots, the MP4 (attached, or "awaiting owner OK to render"), the parity test result, the Lighthouse before/after numbers, and the note that deploy waits on merge.
