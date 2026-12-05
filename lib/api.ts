import "server-only";
import { createHash } from "node:crypto";
import { clientIp } from "./ratelimit";
import { NextResponse, type NextRequest } from "next/server";
import { isSameOrigin } from "./origin";
import { supabaseAdmin } from "./supabase/admin";
import { hasSupabase, supabaseServer } from "./supabase/server";

/** Seconds until the next hourly window of the Postgres counters opens. */
const untilNextHour = (now = Date.now()) => Math.ceil((3_600_000 - (now % 3_600_000)) / 1000);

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
export async function currentUser() {
  if (!hasSupabase()) return null;
  const sb = await supabaseServer();
  const { data } = await sb.auth.getUser();
  return data.user ? { id: data.user.id, sb } : null;
}

/** True when the case exists and belongs to this user. */
export async function ownsCase(userId: string, caseId: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(caseId)) return false;
  const { data } = await supabaseAdmin().from("cases").select("owner").eq("id", caseId).maybeSingle();
  return Boolean(data && data.owner === userId);
}

export const LIMITS = { analyze: 10, letter: 30, create: 20, complaint: 6, ask: 40 } as const;
export type Bucket = keyof typeof LIMITS;

/** Per-user hourly limits, counted in Postgres (analyze 10, letter 30, create 20, complaint 6). Fails open if the counter is down. */
export async function withinRateLimit(userId: string, bucket: Bucket = "analyze"): Promise<boolean> {
  const sb = supabaseAdmin();
  const { data, error } = await sb.rpc("bump_rate_limit_bucket", { p_owner: userId, p_bucket: bucket, p_limit: LIMITS[bucket] });
  if (!error) return data === true;
  if (bucket !== "analyze") return true;
  // Older schema without buckets.
  const old = await sb.rpc("bump_rate_limit", { p_owner: userId, p_limit: LIMITS.analyze });
  return old.error ? true : old.data === true;
}

/** Per-IP hourly limits in Postgres, shared by every server instance (the gateway's in-memory limiter is per instance). */
export const IP_LIMITS = { ip_ask: 60, ip_analyze: 30, ip_complaint: 20, ip_create: 60 } as const;

/** The IP is stored only as a salted one-way hash, shaped as a uuid for the counter table. */
function ipKey(req: NextRequest): string {
  const h = createHash("sha256").update(`claimback-ip:${process.env.CRON_SECRET ?? ""}:${clientIp(req.headers)}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

/** True while this IP is within its hourly limit for the bucket. Fails open if the counter is down. */
export async function withinIpLimit(req: NextRequest, bucket: keyof typeof IP_LIMITS): Promise<boolean> {
  const { data, error } = await supabaseAdmin().rpc("bump_rate_limit_bucket", { p_owner: ipKey(req), p_bucket: bucket, p_limit: IP_LIMITS[bucket] });
  return error ? true : data === true;
}

/** Atomically move a case into analysis. False if it is already running, already done, or not this user's. */
export async function claimForAnalysis(userId: string, caseId: string): Promise<boolean> {
  const sb = supabaseAdmin();
  const { data, error } = await sb.rpc("claim_case_for_analysis", { p_case: caseId, p_owner: userId });
  if (!error) return data === true;
  // Older schema: conditional update does the same job.
  const { data: rows } = await sb.from("cases").update({ status: "reading", error: null }).eq("id", caseId).eq("owner", userId).in("status", ["new", "error"]).select("id");
  return Boolean(rows?.length);
}

/** Guard for mutating routes: origin, user, and (optionally) case ownership. */
export async function guard(req: NextRequest, caseId?: string) {
  if (!sameOrigin(req)) return { res: err(403, "cross_origin") } as const;
  const user = await currentUser();
  if (!user) return { res: err(401, "no_session") } as const;
  if (caseId && !(await ownsCase(user.id, caseId))) return { res: err(404, "not_found") } as const;
  return { user } as const;
}
