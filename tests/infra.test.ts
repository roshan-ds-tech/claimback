import { describe, expect, it, vi } from "vitest";
import { CircuitBreaker, CircuitOpenError } from "@/lib/breaker";
import { TtlCache, hashKey } from "@/lib/cache";
import { decide, ROUTES } from "@/lib/gateway";
import { SlidingWindowLimiter, clientIp, rateHeaders } from "@/lib/ratelimit";
import { resolveService } from "@/lib/services";

const clock = () => {
  let t = 1_000_000;
  return { now: () => t, tick: (ms: number) => (t += ms) };
};
const boom = () => Promise.reject(Object.assign(new Error("503"), { status: 503 }));

describe("circuit breaker", () => {
  it("opens after the threshold, fails fast, then half-opens and closes on success", async () => {
    const c = clock();
    const b = new CircuitBreaker("t", { failureThreshold: 3, windowMs: 10_000, cooldownMs: 5_000, now: c.now });
    for (let i = 0; i < 3; i++) await expect(b.exec(boom)).rejects.toThrow("503");
    expect(b.snapshot().state).toBe("open");
    const fn = vi.fn(async () => "ok");
    await expect(b.exec(fn)).rejects.toBeInstanceOf(CircuitOpenError);
    expect(fn).not.toHaveBeenCalled(); // no call reaches the dead service
    c.tick(5_000);
    expect(b.snapshot().state).toBe("half_open");
    await expect(b.exec(fn)).resolves.toBe("ok");
    expect(b.snapshot().state).toBe("closed");
  });

  it("re-opens when the half-open trial fails", async () => {
    const c = clock();
    const b = new CircuitBreaker("t", { failureThreshold: 1, cooldownMs: 1_000, now: c.now });
    await expect(b.exec(boom)).rejects.toThrow();
    c.tick(1_000);
    await expect(b.exec(boom)).rejects.toThrow("503");
    expect(b.snapshot().state).toBe("open");
  });

  it("only counts failures inside the window, and ignores errors that aren't the service's fault", async () => {
    const c = clock();
    const b = new CircuitBreaker("t", { failureThreshold: 2, windowMs: 1_000, now: c.now, isFailure: (e) => (e as { status?: number }).status !== 404 });
    await expect(b.exec(boom)).rejects.toThrow();
    c.tick(2_000);
    await expect(b.exec(boom)).rejects.toThrow();
    expect(b.snapshot().state).toBe("closed");
    const nf = () => Promise.reject(Object.assign(new Error("404"), { status: 404 }));
    for (let i = 0; i < 5; i++) await expect(b.exec(nf)).rejects.toThrow("404");
    expect(b.snapshot().state).toBe("closed");
  });
});

describe("ttl cache", () => {
  it("expires entries, evicts least recently used, and loads a missing key once", async () => {
    const c = clock();
    const cache = new TtlCache<number>(2, 1_000, c.now);
    cache.set("a", 1);
    cache.set("b", 2);
    cache.get("a"); // a is now most recent
    cache.set("c", 3);
    expect(cache.get("b")).toBeUndefined();
    expect(cache.get("a")).toBe(1);
    c.tick(1_000);
    expect(cache.get("a")).toBeUndefined();

    const load = vi.fn(async () => 42);
    const all = await Promise.all([cache.getOrLoad("x", load), cache.getOrLoad("x", load), cache.getOrLoad("x", load)]);
    expect(all).toEqual([42, 42, 42]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("does not cache a failed load", async () => {
    const cache = new TtlCache<number>(5, 1_000);
    await expect(cache.getOrLoad("k", () => Promise.reject(new Error("x")))).rejects.toThrow();
    await expect(cache.getOrLoad("k", async () => 7)).resolves.toBe(7);
  });

  it("hashKey is stable and separates different text", () => {
    expect(hashKey("pre-existing disease")).toBe(hashKey("pre-existing disease"));
    expect(hashKey("pre-existing disease")).not.toBe(hashKey("pre-existing diseases"));
  });
});

describe("rate limiter", () => {
  it("allows the limit per window, then blocks with Retry-After, then frees up", () => {
    const c = clock();
    const l = new SlidingWindowLimiter(3, 60_000, c.now);
    expect([1, 2, 3].map(() => l.check("ip").ok)).toEqual([true, true, true]);
    const r = l.check("ip");
    expect(r.ok).toBe(false);
    expect(rateHeaders(r)["Retry-After"]).toBe("60");
    expect(l.check("other-ip").ok).toBe(true); // keys are independent
    c.tick(60_000);
    expect(l.check("ip").ok).toBe(true);
  });

  it("takes the client IP from the first trusted proxy header", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "1.2.3.4, 10.0.0.1" }))).toBe("1.2.3.4");
    expect(clientIp(new Headers({ "x-real-ip": "5.6.7.8", "x-forwarded-for": "1.2.3.4" }))).toBe("5.6.7.8");
  });
});

describe("api gateway", () => {
  const id = "267db8d1-33e2-4315-a295-9a649cbdf843";
  const h = (o: Record<string, string> = {}) => new Headers({ "x-real-ip": `9.9.9.${Math.floor(Math.random() * 250)}`, ...o });

  it("routes known paths, rejects unknown ones and wrong methods", () => {
    expect(decide("GET", `/api/cases/${id}`, h()).ok).toBe(true);
    expect(decide("GET", "/api/nope", h())).toMatchObject({ ok: false, status: 404 });
    expect(decide("PUT", `/api/cases/${id}`, h())).toMatchObject({ ok: false, status: 405, headers: { allow: "GET, DELETE" } });
    expect(decide("GET", "/api/cases/not-a-uuid", h())).toMatchObject({ ok: false, status: 404 });
  });

  it("rewrites the versioned path /api/v1 to the handlers", () => {
    const d = decide("POST", `/api/v1/cases/${id}/analyze`, h());
    expect(d).toMatchObject({ ok: true, rewrite: `/api/cases/${id}/analyze` });
  });

  it("rejects oversized bodies before the handler runs", () => {
    expect(decide("POST", "/api/cases", h({ "content-length": String(1024 * 1024) }))).toMatchObject({ ok: false, status: 413 });
  });

  it("rate limits AI routes per IP and never limits health probes", () => {
    const ip = h({ "x-real-ip": "7.7.7.7" });
    const results = Array.from({ length: 13 }, () => decide("POST", `/api/cases/${id}/analyze`, ip));
    expect(results.slice(0, 12).every((r) => r.ok)).toBe(true);
    expect(results[12]).toMatchObject({ ok: false, status: 429 });
    expect(Array.from({ length: 500 }, () => decide("GET", "/api/health/ready", ip).ok).every(Boolean)).toBe(true);
  });

  it("covers every route handler in app/api", async () => {
    const { readdirSync, statSync } = await import("node:fs");
    const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? walk(`${d}/${f}`) : f === "route.ts" ? [d] : []));
    const paths = walk("app/api").map((d) => d.replace(/^app/, "").replace("[id]", id).replace("[slug]", "strong"));
    for (const p of paths) expect(ROUTES.some((r) => r.pattern.test(p)), p).toBe(true);
  });
});

describe("service discovery", () => {
  it("prefers SERVICE_<NAME>_URL, else derives from the Supabase project", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abc.supabase.co");
    expect(resolveService("embed")).toMatchObject({ url: "https://abc.supabase.co/functions/v1/embed", source: "derived" });
    vi.stubEnv("SERVICE_EMBED_URL", "http://embed.claimback.svc.cluster.local:8000/");
    expect(resolveService("embed")).toMatchObject({ url: "http://embed.claimback.svc.cluster.local:8000", source: "env" });
    vi.unstubAllEnvs();
  });
});
