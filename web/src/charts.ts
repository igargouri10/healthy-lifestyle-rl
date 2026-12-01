/**
 * Small-multiple line charts (PPO vs rule-based) with a crosshair that is
 * shared across every chart. Plain SVG, no chart library.
 */
import { EpisodeResult } from "./rollout";

const SVG_NS = "http://www.w3.org/2000/svg";

export interface Metric {
  key: "weightKg" | "sleepH" | "steps" | "adherence";
  title: string;
  unit: string;
  format: (v: number) => string;
}

export const METRICS: Metric[] = [
  { key: "weightKg", title: "Weight", unit: "kg", format: (v) => `${v.toFixed(2)} kg` },
  { key: "sleepH", title: "Sleep", unit: "h", format: (v) => `${v.toFixed(2)} h` },
  { key: "steps", title: "Steps", unit: "steps", format: (v) => Math.round(v).toLocaleString("en-US") },
  { key: "adherence", title: "Adherence", unit: "0-1", format: (v) => v.toFixed(3) },
];

export interface Series {
  id: "ppo" | "rule";
  label: string;
  cssVar: string;
  result: EpisodeResult;
}

function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function niceTicks(lo: number, hi: number, count = 4): number[] {
  const span = hi - lo || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) ?? raw;
  const start = Math.ceil(lo / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= hi + 1e-9; v += step) ticks.push(+v.toPrecision(12));
  return ticks;
}

type HoverListener = (dayIdx: number | null) => void;

export class ChartGrid {
  private listeners: HoverListener[] = [];

  constructor(private readonly root: HTMLElement, private readonly tooltip: HTMLElement) {}

  onHover(fn: HoverListener) {
    this.listeners.push(fn);
  }

  private emit(i: number | null) {
    for (const fn of this.listeners) fn(i);
  }

  render(series: Series[]) {
    this.root.replaceChildren();
    this.listeners = [];
    const crosshairs: ((i: number | null) => void)[] = [];
    for (const m of METRICS) crosshairs.push(this.renderOne(m, series));
    this.onHover((i) => crosshairs.forEach((c) => c(i)));
  }

  private renderOne(metric: Metric, series: Series[]): (i: number | null) => void {
    const W = 520;
    const H = 200;
    const pad = { l: 52, r: 16, t: 12, b: 26 };
    const card = document.createElement("figure");
    card.className = "chart";
    const cap = document.createElement("figcaption");
    const title = document.createElement("span");
    title.className = "chart-title";
    title.textContent = metric.title;
    const unit = document.createElement("span");
    unit.className = "chart-unit";
    unit.textContent = metric.unit;
    cap.append(title, unit);
    card.append(cap);

    const n = series[0].result.days.length;
    const values = series.flatMap((s) => s.result.days.map((d) => d[metric.key]));
    let lo = Math.min(...values);
    let hi = Math.max(...values);
    if (metric.key === "adherence") hi = Math.max(hi, 1);
    const padY = (hi - lo) * 0.08 || 1;
    lo -= padY;
    hi += padY;
    const x = (i: number) => pad.l + (i / Math.max(n - 1, 1)) * (W - pad.l - pad.r);
    const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);

    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", class: "chart-svg" });
    svg.setAttribute("aria-label", `${metric.title} over ${n} days, PPO versus rule-based baseline`);

    // Grid + y ticks
    for (const t of niceTicks(lo, hi)) {
      svg.append(el("line", { x1: pad.l, x2: W - pad.r, y1: y(t), y2: y(t), class: "grid" }));
      const lab = el("text", { x: pad.l - 8, y: y(t) + 4, class: "tick", "text-anchor": "end" });
      lab.textContent = metric.key === "steps" ? `${Math.round(t / 1000)}k` : String(+t.toFixed(2));
      svg.append(lab);
    }
    // X ticks (days)
    for (const d of [1, 15, 30, 45, 60].filter((d) => d <= n)) {
      const lab = el("text", { x: x(d - 1), y: H - 6, class: "tick", "text-anchor": "middle" });
      lab.textContent = `d${d}`;
      svg.append(lab);
    }
    svg.append(el("line", { x1: pad.l, x2: W - pad.r, y1: H - pad.b, y2: H - pad.b, class: "axis" }));

    // Lines: rule-based first so PPO draws on top.
    for (const s of [...series].reverse()) {
      const dpath = s.result.days.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d[metric.key]).toFixed(1)}`).join("");
      svg.append(el("path", { d: dpath, class: `line line-${s.id}`, style: `stroke: var(${s.cssVar})` }));
    }

    // Safety interventions (PPO) as a rug along the baseline.
    const ppo = series.find((s) => s.id === "ppo");
    if (ppo) {
      ppo.result.days.forEach((d, i) => {
        if (d.intervention) {
          svg.append(el("rect", { x: x(i) - 1.5, y: H - pad.b - 7, width: 3, height: 7, rx: 1, class: "rug" }));
        }
      });
    }

    // Crosshair + hover dots
    const cross = el("line", { y1: pad.t, y2: H - pad.b, class: "crosshair", visibility: "hidden" });
    svg.append(cross);
    const dots = series.map((s) => {
      const c = el("circle", { r: 4.5, class: "hover-dot", style: `fill: var(${s.cssVar})`, visibility: "hidden" });
      svg.append(c);
      return c;
    });

    const hit = el("rect", { x: pad.l, y: 0, width: W - pad.l - pad.r, height: H, fill: "transparent", tabindex: 0 });
    hit.setAttribute("aria-label", `${metric.title} chart, use arrow keys to inspect days`);
    svg.append(hit);
    card.append(svg);
    this.root.append(card);

    let focusIdx = n - 1;
    const pick = (evt: PointerEvent) => {
      const r = svg.getBoundingClientRect();
      const px = ((evt.clientX - r.left) / r.width) * W;
      return Math.max(0, Math.min(n - 1, Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (n - 1))));
    };
    hit.addEventListener("pointermove", (e) => {
      const i = pick(e);
      this.emit(i);
      this.showTooltip(metric, series, i, e.clientX, e.clientY);
    });
    hit.addEventListener("pointerleave", () => {
      this.emit(null);
      this.tooltip.hidden = true;
    });
    hit.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      focusIdx = Math.max(0, Math.min(n - 1, focusIdx + (e.key === "ArrowRight" ? 1 : -1)));
      this.emit(focusIdx);
      const r = svg.getBoundingClientRect();
      this.showTooltip(metric, series, focusIdx, r.left + (x(focusIdx) / W) * r.width, r.top + 20);
    });
    hit.addEventListener("blur", () => {
      this.emit(null);
      this.tooltip.hidden = true;
    });

    return (i) => {
      if (i === null) {
        cross.setAttribute("visibility", "hidden");
        dots.forEach((d) => d.setAttribute("visibility", "hidden"));
        return;
      }
      cross.setAttribute("x1", String(x(i)));
      cross.setAttribute("x2", String(x(i)));
      cross.setAttribute("visibility", "visible");
      series.forEach((s, k) => {
        dots[k].setAttribute("cx", String(x(i)));
        dots[k].setAttribute("cy", String(y(s.result.days[i][metric.key])));
        dots[k].setAttribute("visibility", "visible");
      });
    };
  }

  private showTooltip(metric: Metric, series: Series[], i: number, cx: number, cy: number) {
    const t = this.tooltip;
    t.replaceChildren();
    const head = document.createElement("div");
    head.className = "tt-head";
    head.textContent = `Day ${i + 1} · ${metric.title}`;
    t.append(head);
    for (const s of series) {
      const d = s.result.days[i];
      const row = document.createElement("div");
      row.className = "tt-row";
      const key = document.createElement("span");
      key.className = "tt-key";
      key.style.background = `var(${s.cssVar})`;
      const val = document.createElement("strong");
      val.textContent = metric.format(d[metric.key]);
      const lab = document.createElement("span");
      lab.className = "tt-label";
      lab.textContent = `${s.label}: ${d.actionMeaning}${d.intervention ? " (safety clipped)" : ""}`;
      row.append(key, val, lab);
      t.append(row);
    }
    t.hidden = false;
    const tw = t.offsetWidth;
    const left = cx + 16 + tw > window.innerWidth ? cx - tw - 16 : cx + 16;
    t.style.left = `${Math.max(8, left)}px`;
    t.style.top = `${cy + 16}px`;
  }
}
