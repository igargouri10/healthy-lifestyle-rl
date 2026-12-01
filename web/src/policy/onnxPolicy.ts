/**
 * Loads the exported PPO actor (obs -> logits) and runs it with
 * onnxruntime-web on the CPU/WASM backend. argmax(logits) equals
 * SB3's `model.predict(obs, deterministic=True)`.
 */
import * as ort from "onnxruntime-web/wasm";
import { OBS_DIM } from "../sim/env";

export interface PolicyMeta {
  label: string;
  obs_dim: number;
  n_actions: number;
  input: string;
  output: string;
}

export class OnnxPolicy {
  private constructor(
    private readonly session: ort.InferenceSession,
    readonly meta: PolicyMeta,
  ) {}

  static async load(baseUrl: string): Promise<OnnxPolicy> {
    // Static hosts (GitHub Pages, Vercel) are not cross-origin isolated,
    // so SharedArrayBuffer threads are unavailable. One thread is plenty
    // for an 18 -> 64 -> 64 -> 8 MLP.
    ort.env.wasm.numThreads = 1;
    const [metaRes, modelRes] = await Promise.all([
      fetch(`${baseUrl}model/policy.json`),
      fetch(`${baseUrl}model/policy.onnx`),
    ]);
    if (!metaRes.ok || !modelRes.ok) throw new Error("Could not download the policy model.");
    const meta = (await metaRes.json()) as PolicyMeta;
    if (meta.obs_dim !== OBS_DIM) throw new Error(`Model expects ${meta.obs_dim} inputs, env gives ${OBS_DIM}.`);
    const bytes = new Uint8Array(await modelRes.arrayBuffer());
    const session = await ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] });
    return new OnnxPolicy(session, meta);
  }

  async logits(obs: Float32Array): Promise<Float32Array> {
    const input = new ort.Tensor("float32", obs, [1, obs.length]);
    const out = await this.session.run({ [this.meta.input]: input });
    return out[this.meta.output].data as Float32Array;
  }

  async act(obs: Float32Array): Promise<{ action: number; probs: number[] }> {
    const l = await this.logits(obs);
    let best = 0;
    for (let i = 1; i < l.length; i++) if (l[i] > l[best]) best = i;
    const m = Math.max(...l);
    const exps = Array.from(l, (v) => Math.exp(v - m));
    const z = exps.reduce((a, b) => a + b, 0);
    return { action: best, probs: exps.map((e) => e / z) };
  }
}
