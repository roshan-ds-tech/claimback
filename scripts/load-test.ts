/**
 * Load and stress test, read-only (no analyses, no Gemini calls, no emails).
 *   phase 1  pages under concurrent load (server-rendered HTML)
 *   phase 2  public API under concurrent load (cached sample data, health)
 *   phase 3  stress: a burst against an AI route from one IP must be cut off by the rate limiter (429)
 * Reports requests/second, p50/p95/p99 latency and status codes. Exits non-zero if error rates or p95 are too high.
 *   npm run test:load        BASE_URL=http://localhost:3100 CONCURRENCY=10 SECONDS=10 npm run test:load
 */
const BASE = (process.env.BASE_URL ?? "https://claimback-plum.vercel.app").replace(/\/$/, "");
const CONCURRENCY = Number(process.env.CONCURRENCY ?? 20);
const SECONDS = Number(process.env.SECONDS ?? 15);

type Result = { ms: number; status: number };

async function phase(name: string, paths: string[], opts: { concurrency: number; seconds: number }) {
  const results: Result[] = [];
  const until = Date.now() + opts.seconds * 1000;
  let i = 0;
  const worker = async () => {
    while (Date.now() < until) {
      const path = paths[i++ % paths.length];
      const t0 = performance.now();
      try {
        const res = await fetch(BASE + path, { headers: { "user-agent": "claimback-load-test" } });
        await res.arrayBuffer();
        results.push({ ms: performance.now() - t0, status: res.status });
      } catch {
        results.push({ ms: performance.now() - t0, status: 0 });
      }
    }
  };
  const t0 = Date.now();
  await Promise.all(Array.from({ length: opts.concurrency }, worker));
  const secs = (Date.now() - t0) / 1000;
  const ok = results.filter((r) => r.status >= 200 && r.status < 400);
  const ms = ok.map((r) => r.ms).sort((a, b) => a - b);
  const q = (p: number) => (ms.length ? Math.round(ms[Math.min(ms.length - 1, Math.floor(p * ms.length))]) : 0);
  const codes = results.reduce<Record<number, number>>((m, r) => ((m[r.status] = (m[r.status] ?? 0) + 1), m), {});
  console.log(
    `${name.padEnd(34)} ${String(results.length).padStart(5)} req  ${(results.length / secs).toFixed(1).padStart(6)} req/s  p50 ${q(0.5)} ms  p95 ${q(0.95)} ms  p99 ${q(0.99)} ms  codes ${JSON.stringify(codes)}`,
  );
  return { total: results.length, successful: ok.length, p95: q(0.95), limited: codes[429] ?? 0 };
}

async function main() {
  console.log(`Load test against ${BASE}: ${CONCURRENCY} concurrent users, ${SECONDS}s per phase\n`);
  let failed = false;

  const pages = await phase(
    "1. pages (/, /about, /test-kit, sample)",
    ["/", "/about", "/test-kit", "/case/sample-strong", "/rights"],
    { concurrency: CONCURRENCY, seconds: SECONDS },
  );
  if (!pages.successful || (pages.total - pages.successful) / pages.total > 0.01) failed = true;
  if (pages.p95 > 3000) failed = true;

  const api = await phase(
    "2. public API (samples, health)",
    ["/api/samples/strong", "/api/samples/worth", "/api/health/live"],
    { concurrency: CONCURRENCY, seconds: SECONDS },
  );
  if (!api.successful || (api.total - api.successful - api.limited) / api.total > 0.01) failed = true;

  // 3. Stress: one IP hammers an AI route (fake case id, so no Gemini work runs). Two layers apply: the gateway's
  // in-memory limit per instance, and a durable per-IP limit in Postgres (60 an hour) shared by every instance.
  // Everything beyond that must be refused with 429, never a 5xx.
  const burst: Result[] = [];
  await Promise.all(
    Array.from({ length: 80 }, async () => {
      const t0 = performance.now();
      const res = await fetch(`${BASE}/api/cases/00000000-0000-4000-8000-000000000000/ask`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: BASE },
        body: "{}",
      });
      burst.push({ ms: performance.now() - t0, status: res.status });
    }),
  );
  const limited = burst.filter((r) => r.status === 429).length;
  const fivexx = burst.filter((r) => r.status >= 500).length;
  console.log(
    `${"3. stress: 80-request burst on /ask".padEnd(34)} ${limited} refused with 429, ${fivexx} server errors, codes ${JSON.stringify(burst.reduce<Record<number, number>>((m, r) => ((m[r.status] = (m[r.status] ?? 0) + 1), m), {}))}`,
  );
  if (limited === 0 || fivexx > 0) failed = true;

  console.log(
    `\n${failed ? "FAILED: error rate, latency or rate limiting outside limits" : "PASSED: no server errors, p95 within budget, abuse rate-limited"}`,
  );
  process.exit(failed ? 1 : 0);
}

main();
