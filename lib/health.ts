import "server-only";
import { breakerStates } from "./breaker";
import { cacheStats, namedCache } from "./cache";
import { ENGINE_VERSION, features } from "./env";
import { mailTransport } from "./mailer";
import { instanceId, serviceRegistry } from "./services";
import { supabaseAdmin } from "./supabase/admin";

type Check = "ok" | "off" | "fail";
type Checks = { gemini: Check; database: Check; classifier: Check; storage: Check };

/** Dependency checks are cached for 10 s, so frequent monitor pings don't hammer the database. */
const probe = namedCache<Checks>("health", 1, 10_000);

async function runChecks(): Promise<Checks> {
  const f = features();
  const checks: Checks = { gemini: f.gemini ? "ok" : "off", database: "off", classifier: "off", storage: "off" };
  if (f.gemini && breakerStates().gemini?.state === "open") checks.gemini = "fail";
  if (f.serverDb) {
    const sb = supabaseAdmin();
    const timeout = AbortSignal.timeout(4000);
    const [db, ex, st] = await Promise.all([
      sb.from("cases").select("id", { count: "exact", head: true }).abortSignal(timeout),
      sb.from("reason_examples").select("id", { count: "exact", head: true }).abortSignal(timeout),
      sb.storage.getBucket("uploads").catch(() => ({ data: null, error: new Error("storage") })),
    ]);
    checks.database = db.error ? "fail" : "ok";
    checks.classifier = ex.error ? "fail" : (ex.count ?? 0) >= 90 ? "ok" : "fail";
    checks.storage = st.error ? "fail" : st.data?.public === false ? "ok" : "fail";
  }
  return checks;
}

export const dependencyChecks = () => probe.getOrLoad("deps", runChecks);

const started = Date.now();

export async function healthReport() {
  const checks = await dependencyChecks();
  const ready = Object.values(checks).every((v) => v === "ok");
  return {
    status: ready ? "ready" : "degraded",
    engine: ENGINE_VERSION,
    checks,
    samples: "ok",
    email: mailTransport(),
    instance: instanceId(),
    uptimeS: Math.round((Date.now() - started) / 1000),
    services: serviceRegistry(),
    circuits: breakerStates(),
    caches: cacheStats(),
  };
}

/** Ready to take traffic: the database and storage answer. Gemini being down doesn't count, since samples,
 *  saved cases and letters still work through the fallbacks. */
export async function isReady() {
  const c = await dependencyChecks();
  return !features().serverDb || (c.database === "ok" && c.storage === "ok");
}
