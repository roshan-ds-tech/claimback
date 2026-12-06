import { hostname } from "node:os";
import { breakerStates } from "./breaker";
import { env } from "./env";

/**
 * Service discovery: one place that says where each upstream lives, instead of URLs scattered in the code.
 *
 * Resolution order for every service:
 *   1. SERVICE_<NAME>_URL     an env var override (e.g. on Vercel, to point at a different embed function)
 *   2. a derived default      e.g. the embed function lives under the Supabase project URL
 */
export type ServiceName = "supabase" | "embed" | "gemini" | "self";

type Service = { name: ServiceName; url: string | null; source: "env" | "derived" | "none"; breaker?: string };

const envKey = (n: ServiceName) => `SERVICE_${n.toUpperCase()}_URL`;
const trim = (u: string) => u.replace(/\/+$/, "");

function derived(n: ServiceName): string | null {
  const sb = env().NEXT_PUBLIC_SUPABASE_URL;
  switch (n) {
    case "supabase":
      return sb ?? null;
    case "embed":
      return sb ? `${trim(sb)}/functions/v1/embed` : null;
    case "gemini":
      return "https://generativelanguage.googleapis.com";
    case "self":
      return env().VERCEL_URL ? `https://${env().VERCEL_URL}` : `http://127.0.0.1:${env().PORT ?? 3000}`;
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
    return {
      name: n,
      host: s.url ? new URL(s.url).host : null,
      source: s.source,
      circuit: b ? (states[b]?.state ?? "closed") : undefined,
    };
  });
}

/** Which region/instance answered. Shown in /api/health and the x-served-by header. */
export function instanceId(): string {
  return env().VERCEL ? `vercel-${env().VERCEL_REGION ?? "fn"}` : hostname();
}
