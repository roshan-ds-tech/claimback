import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ADMIN_COOKIE, adminEnabled, checkPassword, cookieOptions, newSession } from "@/lib/admin/auth";
import { err, sameOrigin } from "@/lib/infra/api";
import { clientIp } from "@/lib/infra/ratelimit";
import { log } from "@/lib/infra/log";

const Body = z.object({ password: z.string().min(1).max(200) });
/** Every failed attempt waits this long, which makes guessing slow. */
const FAILED_LOGIN_DELAY_MS = 600;

/** Admin sign-in. Per-IP attempts are limited by the gateway ("auth" class); failures are slowed down too. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return err(403, "cross_origin");
  if (!adminEnabled()) return err(503, "admin_off");
  // A malformed body gets the same answer as a wrong password, so nothing is learned from the difference.
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success || !checkPassword(body.data.password)) {
    log.warn("admin login failed", { ip: clientIp(req.headers) });
    await new Promise((r) => setTimeout(r, FAILED_LOGIN_DELAY_MS));
    return err(401, "wrong_password");
  }
  const s = newSession();
  const res = NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  res.cookies.set(ADMIN_COOKIE, s.value, cookieOptions(s.maxAge));
  return res;
}
