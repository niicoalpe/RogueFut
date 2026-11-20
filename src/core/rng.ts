import { RNG_STREAMS, RngStreamName } from './types';

/**
 * Deterministic 32-bit FNV-1a + Murmur3 finalizer hash for string or numeric seeds.
 * Never touches Math.random or Date.now.
 */
export function hashSeed(input: string | number): number {
  const str = String(input);
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Derives an isolated 32-bit stream seed from a master seed and stream identifier.
 */
export function deriveStreamSeed(masterSeed: string | number, stream: RngStreamName): number {
  const baseHash = hashSeed(masterSeed);
  const streamSalt = hashSeed(`roguefut::stream::${stream}`);
  let mixed = (baseHash ^ Math.imul(streamSalt, 0x9e3779b1)) >>> 0;
  mixed ^= mixed >>> 16;
  mixed = Math.imul(mixed, 0x85ebca6b) >>> 0;
  mixed ^= mixed >>> 13;
  return mixed >>> 0;
}

export interface StreamSnapshot {
  state: number;
  calls: number;
}

export type RngSuiteSnapshot = Record<RngStreamName, StreamSnapshot>;

/**
 * Pure Mulberry32 deterministic PRNG stream.
 */
export class Mulberry32Stream {
  private state: number;
  private calls: number;

  constructor(seed: number, initialCalls = 0) {
    this.state = seed >>> 0;
    this.calls = initialCalls;
  }

  /**
   * Returns a deterministic float in [0, 1).
   */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0;
    this.calls += 1;
    let t = Math.imul(this.state ^ (this.state >>> 15), this.state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /**
   * Returns a deterministic integer in [min, max] (inclusive).
   */
  nextInt(min: number, max: number): number {
    const lo = Math.ceil(min);
    const hi = Math.floor(max);
    if (hi < lo) {
      throw new Error(`Invalid nextInt bounds: [${min}, ${max}]`);
    }
    return lo + Math.floor(this.next() * (hi - lo + 1));
  }

  /**
   * Returns a deterministic float in [min, max].
   */
  nextFloat(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /**
   * Deterministically picks one element from a non-empty array.
   */
  pick<T>(items: readonly T[]): T {
    if (items.length === 0) {
      throw new Error('Cannot pick from an empty array');
    }
    return items[this.nextInt(0, items.length - 1)];
  }

  snapshot(): StreamSnapshot {
    return { state: this.state >>> 0, calls: this.calls };
  }

  static fromSnapshot(snapshot: StreamSnapshot): Mulberry32Stream {
    return new Mulberry32Stream(snapshot.state, snapshot.calls);
  }
}

/**
 * Isolated multi-stream PRNG suite for RogueFut Arcade V1.
 * Each domain stream ('partido', 'duelo', 'tienda', 'sobres', 'cosmetico')
 * advances independently with zero cross-contamination.
 */
export class RogueFutRng {
  readonly masterSeed: string;
  private readonly streams: Record<RngStreamName, Mulberry32Stream>;

  constructor(masterSeed: string | number = 'ROGUEFUT-V1', snapshots?: RngSuiteSnapshot) {
    this.masterSeed = String(masterSeed);
    this.streams = {
      partido: snapshots
        ? Mulberry32Stream.fromSnapshot(snapshots.partido)
        : new Mulberry32Stream(deriveStreamSeed(this.masterSeed, 'partido')),
      duelo: snapshots
        ? Mulberry32Stream.fromSnapshot(snapshots.duelo)
        : new Mulberry32Stream(deriveStreamSeed(this.masterSeed, 'duelo')),
      tienda: snapshots
        ? Mulberry32Stream.fromSnapshot(snapshots.tienda)
        : new Mulberry32Stream(deriveStreamSeed(this.masterSeed, 'tienda')),
      sobres: snapshots
        ? Mulberry32Stream.fromSnapshot(snapshots.sobres)
        : new Mulberry32Stream(deriveStreamSeed(this.masterSeed, 'sobres')),
      cosmetico: snapshots
        ? Mulberry32Stream.fromSnapshot(snapshots.cosmetico)
        : new Mulberry32Stream(deriveStreamSeed(this.masterSeed, 'cosmetico')),
    };
  }

  stream(name: RngStreamName): Mulberry32Stream {
    return this.streams[name];
  }

  snapshot(): RngSuiteSnapshot {
    const out = {} as RngSuiteSnapshot;
    for (const name of RNG_STREAMS) {
      out[name] = this.streams[name].snapshot();
    }
    return out;
  }

  clone(): RogueFutRng {
    return new RogueFutRng(this.masterSeed, this.snapshot());
  }
}
