import "server-only";
import { createHash } from "node:crypto";
import { clientIp } from "./ratelimit";
import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { CASE_ID_RE } from "./gateway";
import { isSameOrigin } from "./origin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { hasSupabase, supabaseServer } from "@/lib/supabase/server";
import { env } from "./env";

/** Seconds until the next hourly window of the Postgres counters opens. */
const HOUR_MS = 3_600_000;
const untilNextHour = (now = Date.now()) => Math.ceil((HOUR_MS - (now % HOUR_MS)) / 1000);

export const err = (status: number, error: string, extra: Record<string, unknown> = {}) =>
  NextResponse.json(
    { error, ...extra },
    {
      status,
      headers: {
        "cache-control": "no-store",
        ...(status === 429 ? { "retry-after": String(untilNextHour()) } : {}),
        ...(status === 503 && typeof extra.retryAfter === "number" ? { "retry-after": String(extra.retryAfter) } : {}),
      },
    },
  );

/** CSRF: data-changing requests must come from our own origin. */
export function sameOrigin(req: NextRequest): boolean {
  return isSameOrigin(req.headers);
}

/** The signed-in (anonymous) user, or null. */
async function currentUser() {
  if (!hasSupabase()) return null;
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  return data.user ? { id: data.user.id, sb } : null;
}

/** True when the case exists and belongs to this user. */
export async function ownsCase(userId: string, caseId: string): Promise<boolean> {
  if (!CASE_ID_RE.test(caseId)) return false;
  const { data } = await supabaseAdmin().from("cases").select("owner").eq("id", caseId).maybeSingle();
  return Boolean(data && data.owner === userId);
}

/** Per-user actions allowed per hour. */
const USER_HOURLY_LIMITS = { analyze: 10, letter: 30, create: 20, complaint: 6, ask: 40, email: 6 } as const;
export type UserBucket = keyof typeof USER_HOURLY_LIMITS;

/** Counts one action against an hourly limit in Postgres. True while within it; fails open if the counter is down. */
async function bump(owner: string, bucket: string, limit: number): Promise<boolean> {
  const { data, error } = await supabaseAdmin().rpc("bump_rate_limit_bucket", {
    p_owner: owner,
    p_bucket: bucket,
    p_limit: limit,
  });
  return error ? true : data === true;
}

/** True while this user is within the hourly limit for the bucket. */
export const withinRateLimit = (userId: string, bucket: UserBucket) => bump(userId, bucket, USER_HOURLY_LIMITS[bucket]);

/** Per-IP actions allowed per hour, in Postgres and shared by every server instance (the gateway's limiter is per minute and per instance). */
const IP_HOURLY_LIMITS = { ip_ask: 60, ip_analyze: 30, ip_complaint: 20, ip_create: 60, ip_email: 12 } as const;
export type IpBucket = keyof typeof IP_HOURLY_LIMITS;

/** The IP is stored only as a salted one-way hash, shaped as a uuid for the counter table. */
function ipKey(req: NextRequest): string {
  const h = createHash("sha256")
    .update(`claimback-ip:${env().CRON_SECRET ?? ""}:${clientIp(req.headers)}`)
    .digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** True while this IP is within its hourly limit for the bucket. */
export const withinIpLimit = (req: NextRequest, bucket: IpBucket) => bump(ipKey(req), bucket, IP_HOURLY_LIMITS[bucket]);

/** Atomically move a case into analysis. False if it is already running, already done, or not this user's. */
export async function claimForAnalysis(userId: string, caseId: string): Promise<boolean> {
  const sb = supabaseAdmin();
  const { data, error } = await sb.rpc("claim_case_for_analysis", { p_case: caseId, p_owner: userId });
  return !error && data === true;
}

/** Guard for mutating routes: origin, user, and (optionally) case ownership. */
async function guard(req: NextRequest, caseId?: string) {
  if (!sameOrigin(req)) return { res: err(403, "cross_origin") } as const;
  const user = await currentUser();
  if (!user) return { res: err(401, "no_session") } as const;
  if (caseId && !(await ownsCase(user.id, caseId))) return { res: err(404, "not_found") } as const;
  return { user } as const;
}

type Denied = { res: NextResponse };

/**
 * The full check for a case route, in order: same origin, a session, case ownership (when `caseId` is given), then
 * the per-IP and per-user hourly limits (when buckets are given). Returns the user, or the response to send.
 */
export async function authorize(
  req: NextRequest,
  opts: { caseId?: string; ip?: IpBucket; user?: UserBucket; rid?: string } = {},
): Promise<{ user: NonNullable<Awaited<ReturnType<typeof currentUser>>> } | Denied> {
  const g = await guard(req, opts.caseId);
  if ("res" in g) return g;
  return (await limited(req, { ...opts, userId: g.user.id })) ?? g;
}

/**
 * The hourly limits on their own, for routes that must check them later than authorize() would (after a cheaper
 * refusal, so a request that fails anyway doesn't use up the family's quota). A 429 response, or null when allowed.
 */
export async function limited(
  req: NextRequest,
  opts: { ip?: IpBucket; user?: UserBucket; userId?: string; rid?: string },
): Promise<Denied | null> {
  const over =
    (opts.ip && !(await withinIpLimit(req, opts.ip))) ||
    (opts.user && opts.userId && !(await withinRateLimit(opts.userId, opts.user)));
  return over ? { res: err(429, "rate_limited", { rid: opts.rid }) } : null;
}

/** A 400 response naming the fields that failed a schema. */
export const invalid = (error: z.ZodError) =>
  err(400, "invalid", { fields: error.issues.map((i) => i.path.join(".") || i.message) });

/** Parses a JSON body against a schema: the data, or a 400 response naming the fields that failed. */
export async function readJson<S extends z.ZodType>(
  req: NextRequest,
  schema: S,
): Promise<{ data: z.infer<S> } | Denied> {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  return parsed.success ? { data: parsed.data } : { res: invalid(parsed.error) };
}

/** JSON.parse that returns null instead of throwing on malformed input. */
export function parseJsonOrNull(text: string | null): unknown {
  if (text === null) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
