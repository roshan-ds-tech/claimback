/**
 * In-memory LRU cache with a time-to-live and single-flight loading: when ten requests ask for the same
 * missing key at once, the loader runs once and all ten get its result.
 *
 * Per server instance (no shared cache server needed). Used for things that are the same for everyone:
 * sample case views, embeddings of identical text, Gemini model discovery, health probe results.
 * Never for anything personal.
 */
export class TtlCache<V> {
  private map = new Map<string, { v: V; exp: number }>();
  private inflight = new Map<string, Promise<V>>();
  private stats = { hits: 0, misses: 0 };

  constructor(
    private readonly max: number,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  get(key: string): V | undefined {
    const e = this.map.get(key);
    if (!e) return undefined;
    if (e.exp <= this.now()) {
      this.map.delete(key);
      return undefined;
    }
    // refresh LRU position
    this.map.delete(key);
    this.map.set(key, e);
    return e.v;
  }

  set(key: string, v: V, ttlMs = this.ttlMs) {
    this.map.delete(key);
    this.map.set(key, { v, exp: this.now() + ttlMs });
    while (this.map.size > this.max) this.map.delete(this.map.keys().next().value as string);
  }

  async getOrLoad(key: string, load: () => Promise<V>, ttlMs = this.ttlMs): Promise<V> {
    const hit = this.get(key);
    if (hit !== undefined) {
      this.stats.hits++;
      return hit;
    }
    this.stats.misses++;
    const running = this.inflight.get(key);
    if (running) return running;
    const p = load()
      .then((v) => (this.set(key, v, ttlMs), v))
      .finally(() => this.inflight.delete(key));
    this.inflight.set(key, p);
    return p;
  }

  delete(key: string) {
    this.map.delete(key);
  }

  get size() {
    return this.map.size;
  }

  snapshot() {
    return { size: this.map.size, ...this.stats };
  }
}

const caches = new Map<string, TtlCache<unknown>>();

/** Named, shared caches so /api/health can report hit rates. */
export function namedCache<V>(name: string, max: number, ttlMs: number): TtlCache<V> {
  let c = caches.get(name);
  if (!c) caches.set(name, (c = new TtlCache<unknown>(max, ttlMs)));
  return c as TtlCache<V>;
}

export function cacheStats() {
  return Object.fromEntries([...caches].map(([k, c]) => [k, c.snapshot()]));
}

/** Short stable key for long text (FNV-1a, 2 x 32 bit). Not for security. */
export function hashKey(s: string): string {
  let a = 0x811c9dc5,
    b = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x85ebca6b);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36) + s.length.toString(36);
}
