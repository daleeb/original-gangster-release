type Snapshot = { rngState: number; rngHigh?: number };

/** The 32-bit generation stream, also used for play in legacy saves. */
export class Rng {
  private s: number;

  constructor(seed: number) {
    // Avoid the degenerate zero state.
    this.s = (seed >>> 0) || 0x9e3779b9;
  }

  get state(): number {
    return this.s >>> 0;
  }

  set state(v: number) {
    this.s = (v >>> 0) || 0x9e3779b9;
  }

  saveTo(snapshot: Snapshot): void {
    snapshot.rngState = this.state;
    delete snapshot.rngHigh;
  }

  /** mulberry32 — fast, good distribution, tiny state. */
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Uniform float in [min, max). */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** Uniform integer in [min, max] inclusive. */
  int(min: number, max: number): number {
    if (max < min) return min;
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** True with probability p. */
  chance(p: number): boolean {
    return this.next() < p;
  }

  pick<T>(arr: readonly T[]): T {
    return arr[this.int(0, arr.length - 1)];
  }

  /** Weighted pick. Weights need not be normalised; non-positive weights are skipped. */
  weighted<T>(entries: readonly { item: T; weight: number }[]): T {
    let total = 0;
    for (const e of entries) if (e.weight > 0) total += e.weight;
    if (total <= 0) return entries[0].item;
    let roll = this.next() * total;
    for (const e of entries) {
      if (e.weight <= 0) continue;
      roll -= e.weight;
      if (roll <= 0) return e.item;
    }
    return entries[entries.length - 1].item;
  }

  /** In-place Fisher-Yates. Returns the same array for convenience. */
  shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      const t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }

  /** Roughly normal via the mean of 3 uniforms, clamped to [min,max]. */
  bell(min: number, max: number): number {
    const t = (this.next() + this.next() + this.next()) / 3;
    return min + t * (max - min);
  }
}

/** DefaultRng and IRng::below in full_recode/src/core/rng/rng.cpp.
 * Use two unsigned words on disk so JSON never rounds a 64-bit integer. */
export class PlayRng extends Rng {
  private bits: bigint;

  constructor(seed: number, saved?: Snapshot) {
    super(seed);
    if (saved?.rngHigh != null) {
      this.bits = (BigInt(saved.rngHigh) << 32n) | BigInt(saved.rngState);
      return;
    }
    const step = 0x9e3779b97f4a7c15n;
    let z = BigInt(seed >>> 0) + step;
    z = BigInt.asUintN(64, (z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n);
    z = BigInt.asUintN(64, (z ^ (z >> 27n)) * 0x94d049bb133111ebn);
    this.bits = (z ^ (z >> 31n)) || step;
  }

  override get state(): number { return Number(this.bits & 0xffffffffn); }
  override set state(low: number) {
    this.bits = ((this.bits & ~0xffffffffn) | BigInt(low >>> 0)) || 1n;
  }

  override saveTo(snapshot: Snapshot): void {
    snapshot.rngState = this.state;
    snapshot.rngHigh = Number(this.bits >> 32n);
  }

  private word(): number {
    let x = this.bits;
    x ^= x >> 12n;
    x ^= BigInt.asUintN(64, x << 25n);
    this.bits = x ^ (x >> 27n);
    return Number(BigInt.asUintN(64, this.bits * 0x2545f4914f6cdd1dn) >> 32n);
  }

  override next(): number { return this.word() / 4294967296; }

  override int(min: number, max: number): number {
    const bound = max - min + 1;
    if (max < min) return min;
    if (!Number.isInteger(bound) || bound > 0xffffffff) return super.int(min, max);
    const limit = 0xffffffff - (0xffffffff % bound);
    let r: number;
    do { r = this.word(); } while (r > limit);
    return min + r % bound;
  }
}
