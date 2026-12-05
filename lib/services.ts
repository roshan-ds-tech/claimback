import { hostname } from "node:os";
import { breakerStates } from "./breaker";

/**
 * Service discovery: one place that says where each upstream lives, instead of URLs scattered in the code.
 *
 * Resolution order for every service:
 *   1. SERVICE_<NAME>_URL     set by the platform (a Kubernetes ConfigMap, docker-compose, Vercel env)
 *   2. a derived default      e.g. the embed function lives under the Supabase project URL
 *
 * Inside Kubernetes the app itself is found through cluster DNS (Service "claimback" →
 * claimback.claimback.svc.cluster.local, plus a headless Service listing every pod), and nginx in
 * docker-compose re-resolves the "app" name through Docker's DNS so new replicas join the pool on their own.
 * See deploy/README.md.
 */
export type ServiceName = "supabase" | "embed" | "gemini" | "self";

type Service = { name: ServiceName; url: string | null; source: "env" | "derived" | "none"; breaker?: string };

const envKey = (n: ServiceName) => `SERVICE_${n.toUpperCase()}_URL`;
const trim = (u: string) => u.replace(/\/+$/, "");

function derived(n: ServiceName): string | null {
  const sb = process.env.NEXT_PUBLIC_SUPABASE_URL;
  switch (n) {
    case "supabase":
      return sb ?? null;
    case "embed":
      return sb ? `${trim(sb)}/functions/v1/embed` : null;
    case "gemini":
      return "https://generativelanguage.googleapis.com";
    case "self":
      return process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : `http://127.0.0.1:${process.env.PORT ?? 3000}`;
  }
}

export function resolveService(n: ServiceName): Service {
  const fromEnv = process.env[envKey(n)];
  if (fromEnv) return { name: n, url: trim(fromEnv), source: "env" };
  const d = derived(n);
  return { name: n, url: d, source: d ? "derived" : "none" };
}

const BREAKER_OF: Partial<Record<ServiceName, string>> = { gemini: "gemini", embed: "embed-edge" };

/** The registry as /api/health shows it: where each service is, how it was found, and its circuit state. */
export function serviceRegistry() {
  const states = breakerStates();
  return (["supabase", "embed", "gemini"] as ServiceName[]).map((n) => {
    const s = resolveService(n);
    const b = BREAKER_OF[n];
    return { name: n, host: s.url ? new URL(s.url).host : null, source: s.source, circuit: b ? (states[b]?.state ?? "closed") : undefined };
  });
}

/** Which replica answered. Shown in /api/health and the x-served-by header, so load balancing is visible. */
export function instanceId(): string {
  // Not $HOSTNAME: the standalone server uses it as the bind address (0.0.0.0) in containers.
  return process.env.POD_NAME ?? (process.env.VERCEL ? `vercel-${process.env.VERCEL_REGION ?? "fn"}` : hostname());
}
