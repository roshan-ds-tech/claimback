/**
 * Sliding-window rate limiter kept in memory (per server instance). This is the gateway's fast first line:
 * it turns away floods by IP before any database or AI work. The per-user hourly limits in Postgres
 * (lib/api.ts withinRateLimit) stay the source of truth across all instances.
 */
export type RateResult = { ok: boolean; limit: number; remaining: number; resetMs: number };

export class SlidingWindowLimiter {
  private hits = new Map<string, number[]>();
  private lastSweep = 0;

  constructor(
    readonly limit: number,
    readonly windowMs: number,
    private readonly now: () => number = Date.now,
    private readonly maxKeys = 50_000,
  ) {}

  check(key: string): RateResult {
    const now = this.now();
    this.sweep(now);
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < this.windowMs);
    const resetMs = list.length ? this.windowMs - (now - list[0]) : this.windowMs;
    if (list.length >= this.limit) {
      this.hits.set(key, list);
      return { ok: false, limit: this.limit, remaining: 0, resetMs };
    }
    list.push(now);
    this.hits.set(key, list);
    return { ok: true, limit: this.limit, remaining: this.limit - list.length, resetMs };
  }

  /** Drop idle keys now and then so memory stays bounded under many distinct IPs. */
  private sweep(now: number) {
    if (now - this.lastSweep < this.windowMs && this.hits.size < this.maxKeys) return;
    this.lastSweep = now;
    for (const [k, list] of this.hits) if (!list.length || now - list[list.length - 1] >= this.windowMs) this.hits.delete(k);
    if (this.hits.size >= this.maxKeys) this.hits.clear();
  }
}

/** Standard RateLimit headers (IETF draft) plus Retry-After when blocked. */
export function rateHeaders(r: RateResult): Record<string, string> {
  const reset = Math.ceil(r.resetMs / 1000);
  const h: Record<string, string> = {
    "RateLimit-Limit": String(r.limit),
    "RateLimit-Remaining": String(r.remaining),
    "RateLimit-Reset": String(reset),
  };
  if (!r.ok) h["Retry-After"] = String(reset);
  return h;
}

/** Client IP as seen by the first trusted proxy (Vercel's edge, nginx or the ingress controller). */
export function clientIp(h: Headers): string {
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}
