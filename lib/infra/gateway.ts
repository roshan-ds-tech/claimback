import { SlidingWindowLimiter, clientIp, rateHeaders, type RateResult } from "./ratelimit";

/**
 * API gateway rules, applied in proxy.ts before any route handler runs:
 *   routing     /api/v1/* is the versioned public path; it is rewritten to the handlers under /api/*
 *   methods     unknown routes → 404, wrong method → 405 with an Allow header (no handler is woken up)
 *   body size   JSON bodies over the route's limit → 413 (uploads go straight to storage, never through here)
 *   rate limit  per-IP sliding window per route class (in memory, per instance), with RateLimit headers
 *   tracing     every request gets an x-request-id that the handlers log and return
 * Auth, ownership and per-user hourly limits stay in the handlers (lib/infra/api.ts), close to the data.
 */
export type RouteClass = "read" | "write" | "ai" | "public" | "ops" | "auth";

type Route = { name: string; pattern: RegExp; methods: string[]; cls: RouteClass; maxBody?: number };

const ID = "[0-9a-fA-F-]{36}";
/** A case id: the same shape the route table accepts. */
export const CASE_ID_RE = new RegExp(`^${ID}$`);
const ID_OR_SAMPLE = `(?:${ID}|sample-[a-z]{2,12})`;
const KB = 1024;

export const ROUTES: Route[] = [
  { name: "auth.email", pattern: /^\/api\/auth\/email$/, methods: ["POST"], cls: "auth", maxBody: 1 * KB },
  { name: "health", pattern: /^\/api\/health(\/(live|ready))?$/, methods: ["GET"], cls: "ops" },
  { name: "cron.cleanup", pattern: /^\/api\/cron\/cleanup$/, methods: ["GET"], cls: "ops" },
  { name: "telemetry", pattern: /^\/api\/telemetry$/, methods: ["POST"], cls: "public", maxBody: 8 * KB },
  { name: "samples.get", pattern: /^\/api\/samples\/[a-z-]{1,40}$/, methods: ["GET"], cls: "public" },
  { name: "admin.login", pattern: /^\/api\/admin\/login$/, methods: ["POST"], cls: "auth", maxBody: 1 * KB },
  { name: "admin.logout", pattern: /^\/api\/admin\/logout$/, methods: ["POST"], cls: "write", maxBody: 1 * KB },
  { name: "cases.create", pattern: /^\/api\/cases$/, methods: ["POST"], cls: "write", maxBody: 16 * KB },
  { name: "cases.item", pattern: new RegExp(`^/api/cases/${ID}$`), methods: ["GET", "DELETE"], cls: "read" },
  {
    name: "cases.analyze",
    pattern: new RegExp(`^/api/cases/${ID}/analyze$`),
    methods: ["POST"],
    cls: "ai",
    maxBody: 1 * KB,
  },
  {
    name: "cases.letter",
    pattern: new RegExp(`^/api/cases/${ID}/letter$`),
    methods: ["POST"],
    cls: "ai",
    maxBody: 4 * KB,
  },
  {
    name: "cases.letterPdf",
    pattern: new RegExp(`^/api/cases/${ID}/letter\\.pdf$`),
    methods: ["GET", "POST"],
    cls: "read",
    maxBody: 64 * KB,
  },
  {
    name: "cases.complaint",
    pattern: new RegExp(`^/api/cases/${ID}/complaint$`),
    methods: ["POST"],
    cls: "write",
    maxBody: 4300 * KB,
  },
  {
    name: "cases.ask",
    pattern: new RegExp(`^/api/cases/${ID_OR_SAMPLE}/ask$`),
    methods: ["POST"],
    cls: "ai",
    maxBody: 4 * KB,
  },
  {
    name: "cases.ombudsmanForm",
    pattern: new RegExp(`^/api/cases/${ID_OR_SAMPLE}/ombudsman-form$`),
    methods: ["POST"],
    cls: "write",
    maxBody: 8 * KB,
  },
  {
    name: "cases.events",
    pattern: new RegExp(`^/api/cases/${ID}/events$`),
    methods: ["POST"],
    cls: "write",
    maxBody: 4 * KB,
  },
  { name: "cases.calendar", pattern: new RegExp(`^/api/cases/${ID}/calendar\\.ics$`), methods: ["GET"], cls: "read" },
];

/** Requests per minute per IP, per instance. Generous for people, tight enough to blunt a script. */
export const IP_PER_MINUTE: Record<RouteClass, number> = {
  read: 120,
  write: 30,
  ai: 12,
  public: 240,
  ops: 120,
  auth: 8,
};

const limiters = Object.fromEntries(
  (Object.keys(IP_PER_MINUTE) as RouteClass[]).map((c) => [c, new SlidingWindowLimiter(IP_PER_MINUTE[c], 60_000)]),
) as Record<RouteClass, SlidingWindowLimiter>;

function matchRoute(path: string): Route | null {
  return ROUTES.find((r) => r.pattern.test(path)) ?? null;
}

export type GatewayDecision =
  | { ok: true; route: Route; rate: RateResult | null; rewrite: string | null }
  | { ok: false; status: number; error: string; headers: Record<string, string> };

/** Pure decision function (easy to test): what the gateway does with this request. */
export function decide(method: string, pathname: string, headers: Headers): GatewayDecision {
  const versioned = /^\/api\/v1(\/.*)$/.exec(pathname);
  const path = versioned ? `/api${versioned[1]}` : pathname;
  const route = matchRoute(path);
  if (!route) return { ok: false, status: 404, error: "no_such_route", headers: {} };

  const m = method === "HEAD" ? "GET" : method;
  if (m === "OPTIONS")
    return { ok: false, status: 204, error: "", headers: { allow: [...route.methods, "OPTIONS"].join(", ") } };
  if (!route.methods.includes(m))
    return { ok: false, status: 405, error: "method_not_allowed", headers: { allow: route.methods.join(", ") } };

  const len = Number(headers.get("content-length") ?? 0);
  if (route.maxBody && len > route.maxBody) return { ok: false, status: 413, error: "body_too_large", headers: {} };

  // Vercel Cron and orchestrator probes are not rate limited.
  const rate = route.cls === "ops" ? null : limiters[route.cls].check(`${route.cls}:${clientIp(headers)}`);
  if (rate && !rate.ok) return { ok: false, status: 429, error: "rate_limited", headers: rateHeaders(rate) };

  return { ok: true, route, rate, rewrite: versioned ? path : null };
}
