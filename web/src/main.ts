import "./style.css";
import { ChartGrid, Series } from "./charts";
import { OnnxPolicy } from "./policy/onnxPolicy";
import { EpisodeResult, runEpisode } from "./rollout";
import { RuleBasedPolicy } from "./sim/baselines";
import { GoalType, PROFILE_LIBRARY, UserProfile } from "./sim/profiles";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const form = $("controls") as HTMLFormElement;
const runBtn = $<HTMLButtonElement>("run");
const status = $("status");
const results = $("results");
const grid = new ChartGrid($("charts"), $("tooltip"));

// Embeds (e.g. a portfolio iframe) can pass ?goal=...&seed=...&autorun=1
const params = new URLSearchParams(location.search);

function fillFromPersona(goal: GoalType) {
  const p = PROFILE_LIBRARY[goal];
  const set = (name: string, v: number | string) => ((form.elements.namedItem(name) as HTMLInputElement).value = String(v));
  set("age", p.age);
  set("sex", p.sexCode);
  set("height", p.heightCm);
  set("weight", p.initialWeightKg);
  set("steps", p.activityBaselineSteps);
  set("sleep", p.sleepBaselineH);
}

function readProfile(): { profile: UserProfile; seed: number } {
  const fd = new FormData(form);
  const num = (k: string) => Number(fd.get(k));
  const goal = fd.get("goal") as GoalType;
  return {
    profile: {
      name: "custom",
      goalType: goal,
      age: Math.trunc(num("age")),
      sexCode: num("sex") === 1 ? 1 : 0,
      heightCm: num("height"),
      initialWeightKg: num("weight"),
      activityBaselineSteps: Math.trunc(num("steps")),
      sleepBaselineH: num("sleep"),
    },
    seed: Math.max(0, Math.trunc(num("seed"))),
  };
}

function stat(label: string, ppo: string, rule: string, note?: string) {
  const box = document.createElement("div");
  box.className = "stat";
  const l = document.createElement("div");
  l.className = "stat-label";
  l.textContent = label;
  const v = document.createElement("div");
  v.className = "stat-values";
  const a = document.createElement("span");
  a.className = "stat-ppo";
  a.textContent = ppo;
  const b = document.createElement("span");
  b.className = "stat-rule";
  b.textContent = rule;
  v.append(a, b);
  box.append(l, v);
  if (note) {
    const n = document.createElement("div");
    n.className = "stat-note";
    n.textContent = note;
    box.append(n);
  }
  return box;
}

function renderStats(ppo: EpisodeResult, rule: EpisodeResult) {
  const last = (r: EpisodeResult) => r.days[r.days.length - 1];
  const mean = (r: EpisodeResult, k: "adherence" | "sleepH") => r.days.reduce((a, d) => a + d[k], 0) / r.days.length;
  const dw = (r: EpisodeResult) => {
    const v = last(r).weightKg - r.startWeightKg;
    return `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(2)} kg`;
  };
  $("stats").replaceChildren(
    stat("Total reward", ppo.totalReward.toFixed(1), rule.totalReward.toFixed(1), "PPO · rule-based"),
    stat("Safety interventions", String(ppo.interventions), String(rule.interventions), "days clipped of 60"),
    stat("Weight change", dw(ppo), dw(rule), "over 60 days"),
    stat("Mean adherence", mean(ppo, "adherence").toFixed(2), mean(rule, "adherence").toFixed(2), "0 to 1"),
  );
}

function renderTimeline(series: Series[]) {
  const root = $("timeline");
  root.replaceChildren();
  for (const s of series) {
    const row = document.createElement("div");
    row.className = "tl-row";
    const name = document.createElement("div");
    name.className = "tl-name";
    name.textContent = s.label;
    const cells = document.createElement("div");
    cells.className = "tl-cells";
    for (const d of s.result.days) {
      const c = document.createElement("span");
      c.className = `tl-cell tl-${s.id}${d.action === 0 ? " tl-hold" : ""}${d.intervention ? " tl-clip" : ""}`;
      c.title = `Day ${d.day}: ${d.actionMeaning}${d.intervention ? ` — safety clipped (${d.clipped.join(", ")})` : ""}`;
      c.setAttribute("aria-label", c.title);
      c.dataset.day = String(d.day - 1);
      cells.append(c);
    }
    row.append(name, cells);
    root.append(row);
  }
  grid.onHover((i) => {
    root.querySelectorAll<HTMLElement>(".tl-cell").forEach((c) => c.classList.toggle("tl-active", c.dataset.day === String(i)));
  });
}

function renderTable(ppo: EpisodeResult, rule: EpisodeResult) {
  const t = $("log") as HTMLTableElement;
  t.replaceChildren();
  const head = t.createTHead().insertRow();
  for (const h of ["Day", "PPO action", "Safety layer", "PPO weight", "PPO sleep", "PPO steps", "Rule-based action", "Rule weight"]) {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = h;
    head.append(th);
  }
  const body = t.createTBody();
  ppo.days.forEach((d, i) => {
    const r = rule.days[i];
    const row = body.insertRow();
    const cells = [
      String(d.day),
      d.actionMeaning,
      d.intervention ? `clipped: ${d.clipped.join(", ")}` : "—",
      d.weightKg.toFixed(2),
      d.sleepH.toFixed(2),
      d.steps.toLocaleString("en-US"),
      r.actionMeaning,
      r.weightKg.toFixed(2),
    ];
    for (const c of cells) row.insertCell().textContent = c;
  });
}

let policy: OnnxPolicy | null = null;

async function run() {
  if (!policy) return;
  const { profile, seed } = readProfile();
  runBtn.disabled = true;
  status.textContent = "Simulating 60 days…";
  try {
    const p = policy;
    const ppo = await runEpisode("ppo", profile, seed, async (obs) => {
      const { action, probs } = await p.act(obs);
      return { action, confidence: probs[action] };
    });
    const rulePolicy = new RuleBasedPolicy();
    const rule = await runEpisode("rule_based", profile, seed, async (obs, info) => ({ action: rulePolicy.act(obs, info) }));
    const series: Series[] = [
      { id: "ppo", label: "PPO agent", cssVar: "--series-1", result: ppo },
      { id: "rule", label: "Rule-based", cssVar: "--series-2", result: rule },
    ];
    results.hidden = false;
    renderStats(ppo, rule);
    grid.render(series);
    renderTimeline(series);
    renderTable(ppo, rule);
    status.textContent = `Done. Seed ${seed}, same random draws for both policies.`;
  } catch (err) {
    console.error(err);
    status.textContent = `Something went wrong: ${(err as Error).message}`;
  } finally {
    runBtn.disabled = false;
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  void run();
});
($("goal") as HTMLSelectElement).addEventListener("change", (e) => fillFromPersona((e.target as HTMLSelectElement).value as GoalType));

const goalParam = params.get("goal") as GoalType | null;
const goal: GoalType = goalParam && goalParam in PROFILE_LIBRARY ? goalParam : "general_wellness";
($("goal") as HTMLSelectElement).value = goal;
fillFromPersona(goal);
const seedParam = params.get("seed");
if (seedParam && /^\d{1,6}$/.test(seedParam)) (form.elements.namedItem("seed") as HTMLInputElement).value = seedParam;
if (params.get("embed") === "1") document.documentElement.classList.add("embed");

OnnxPolicy.load(import.meta.env.BASE_URL)
  .then((p) => {
    policy = p;
    runBtn.disabled = false;
    runBtn.textContent = "Run 60-day simulation";
    if (params.get("autorun") === "1") void run();
  })
  .catch((err) => {
    console.error(err);
    runBtn.textContent = "Model unavailable";
    status.textContent = `Could not load the policy: ${(err as Error).message}`;
  });
