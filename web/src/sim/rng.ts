/**
 * A bit-exact TypeScript port of `numpy.random.default_rng(seed)`:
 * SeedSequence -> PCG64 (XSL-RR 128/64) -> Generator.normal / integers.
 *
 * Only the pieces the simulator uses are ported. Matching NumPy exactly is
 * what lets the parity test compare JS and Python rollouts step by step for
 * the same seed.
 *
 * References (NumPy, BSD-3-Clause):
 *   numpy/random/bit_generator.pyx      SeedSequence
 *   numpy/random/src/pcg64/pcg64.{h,c}  PCG64 state and output
 *   numpy/random/src/distributions/distributions.c
 *                                       random_standard_normal, bounded ints
 */
import { FI_DOUBLE, KI_DOUBLE, WI_DOUBLE, ZIGGURAT_NOR_INV_R, ZIGGURAT_NOR_R } from "./zigguratTables";

const MASK32 = 0xffffffffn;
const MASK64 = (1n << 64n) - 1n;
const MASK128 = (1n << 128n) - 1n;
const PCG_MULT = (2549297995355413924n << 64n) + 4865540595714422341n;

// ---------------------------------------------------------------------------
// SeedSequence (pool_size = 4, no spawn key)
// ---------------------------------------------------------------------------
const INIT_A = 0x43b0d7e5;
const MULT_A = 0x931e8875;
const INIT_B = 0x8b51f9dd;
const MULT_B = 0x58f38ded;
const MIX_MULT_L = 0xca01f9dd;
const MIX_MULT_R = 0x4973f715;
const POOL_SIZE = 4;

const u32 = (x: number) => x >>> 0;
const mul32 = (a: number, b: number) => Math.imul(a, b) >>> 0;

function intToUint32Array(seed: bigint): number[] {
  if (seed < 0n) throw new Error("seed must be non-negative");
  if (seed === 0n) return [0];
  const out: number[] = [];
  let n = seed;
  while (n > 0n) {
    out.push(Number(n & MASK32));
    n >>= 32n;
  }
  return out;
}

function seedSequencePool(seed: bigint): number[] {
  const entropy = intToUint32Array(seed);
  const hashConst = { v: INIT_A };
  const hashmix = (value: number): number => {
    value = u32(value ^ hashConst.v);
    hashConst.v = mul32(hashConst.v, MULT_A);
    value = mul32(value, hashConst.v);
    value = u32(value ^ (value >>> 16));
    return value;
  };
  const mix = (x: number, y: number): number => {
    let r = u32(mul32(MIX_MULT_L, x) - mul32(MIX_MULT_R, y));
    r = u32(r ^ (r >>> 16));
    return r;
  };
  const pool = new Array<number>(POOL_SIZE).fill(0);
  for (let i = 0; i < POOL_SIZE; i++) {
    pool[i] = hashmix(i < entropy.length ? entropy[i] : 0);
  }
  for (let src = 0; src < POOL_SIZE; src++) {
    for (let dst = 0; dst < POOL_SIZE; dst++) {
      if (src !== dst) pool[dst] = mix(pool[dst], hashmix(pool[src]));
    }
  }
  for (let src = POOL_SIZE; src < entropy.length; src++) {
    for (let dst = 0; dst < POOL_SIZE; dst++) {
      pool[dst] = mix(pool[dst], hashmix(entropy[src]));
    }
  }
  return pool;
}

/** SeedSequence(seed).generate_state(n64, np.uint64) */
export function generateState64(seed: bigint, n64: number): bigint[] {
  const pool = seedSequencePool(seed);
  let hashConst = INIT_B;
  const words: number[] = [];
  for (let i = 0; i < n64 * 2; i++) {
    let v = pool[i % POOL_SIZE];
    v = u32(v ^ hashConst);
    hashConst = mul32(hashConst, MULT_B);
    v = mul32(v, hashConst);
    v = u32(v ^ (v >>> 16));
    words.push(v);
  }
  const out: bigint[] = [];
  for (let i = 0; i < n64; i++) {
    // little-endian view of two uint32 words as one uint64
    out.push(BigInt(words[2 * i]) | (BigInt(words[2 * i + 1]) << 32n));
  }
  return out;
}

// ---------------------------------------------------------------------------
// PCG64 bit generator
// ---------------------------------------------------------------------------
export class PCG64 {
  private state = 0n;
  private inc = 0n;
  private hasUint32 = false;
  private uinteger = 0;

  constructor(seed: number | bigint) {
    const val = generateState64(BigInt(seed), 4);
    const initstate = (val[0] << 64n) | val[1];
    const initseq = (val[2] << 64n) | val[3];
    this.state = 0n;
    this.inc = ((initseq << 1n) | 1n) & MASK128;
    this.step();
    this.state = (this.state + initstate) & MASK128;
    this.step();
  }

  private step(): void {
    this.state = (this.state * PCG_MULT + this.inc) & MASK128;
  }

  nextUint64(): bigint {
    this.step();
    const hi = this.state >> 64n;
    const lo = this.state & MASK64;
    const x = hi ^ lo;
    const rot = Number(this.state >> 122n);
    return ((x >> BigInt(rot)) | (x << BigInt((64 - rot) & 63))) & MASK64;
  }

  nextUint32(): number {
    if (this.hasUint32) {
      this.hasUint32 = false;
      return this.uinteger;
    }
    const next = this.nextUint64();
    this.hasUint32 = true;
    this.uinteger = Number(next >> 32n);
    return Number(next & MASK32);
  }

  nextDouble(): number {
    return Number(this.nextUint64() >> 11n) * (1.0 / 9007199254740992.0);
  }
}

// ---------------------------------------------------------------------------
// Generator: the subset of numpy.random.Generator used by the simulator
// ---------------------------------------------------------------------------
export class NumpyGenerator {
  readonly bitgen: PCG64;

  constructor(seed: number | bigint) {
    this.bitgen = new PCG64(seed);
  }

  standardNormal(): number {
    const bg = this.bitgen;
    for (;;) {
      let r = bg.nextUint64();
      const idx = Number(r & 0xffn);
      r >>= 8n;
      const rabs = Number((r >> 1n) & 0x000fffffffffffffn);
      const sign = (r & 1n) === 1n ? -1.0 : 1.0;
      const x = rabs * WI_DOUBLE[idx] * sign;
      if (rabs < KI_DOUBLE[idx]) return x;
      if (idx === 0) {
        for (;;) {
          const xx = -ZIGGURAT_NOR_INV_R * Math.log1p(-bg.nextDouble());
          const yy = -Math.log1p(-bg.nextDouble());
          if (yy + yy > xx * xx) {
            // (rabs >> 8) & 1, done in BigInt-free arithmetic
            const bit = Math.floor(rabs / 256) % 2;
            return bit === 1 ? -(ZIGGURAT_NOR_R + xx) : ZIGGURAT_NOR_R + xx;
          }
        }
      } else if ((FI_DOUBLE[idx - 1] - FI_DOUBLE[idx]) * bg.nextDouble() + FI_DOUBLE[idx] < Math.exp(-0.5 * x * x)) {
        return x;
      }
    }
  }

  /** rng.normal(loc, scale) */
  normal(loc = 0, scale = 1): number {
    return loc + scale * this.standardNormal();
  }

  /** rng.integers(low, high) with high exclusive (int64 dtype, scalar). */
  integers(low: number, high: number): number {
    const rng = high - 1 - low; // inclusive range
    if (rng < 0) throw new Error("low >= high");
    if (rng === 0) return low;
    if (rng > 0xfffffffe) throw new Error("range too large for this port");
    const rngExcl = rng + 1;
    const draw = () => BigInt(this.bitgen.nextUint32()) * BigInt(rngExcl);
    let m = draw();
    let leftover = Number(m & MASK32);
    if (leftover < rngExcl) {
      const threshold = (0xffffffff - rng) % rngExcl;
      while (leftover < threshold) {
        m = draw();
        leftover = Number(m & MASK32);
      }
    }
    return low + Number(m >> 32n);
  }

  /** rng.random() */
  random(): number {
    return this.bitgen.nextDouble();
  }
}
