import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ADMIN_COOKIE, adminEnabled, checkPassword, cookieOptions, newSession } from "@/lib/admin/auth";
import { err, sameOrigin } from "@/lib/api";
import { clientIp } from "@/lib/ratelimit";

const Body = z.object({ password: z.string().min(1).max(200) });

/** Admin sign-in. Per-IP attempts are limited by the gateway ("auth" class); failures are slowed down too. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return err(403, "cross_origin");
  if (!adminEnabled()) return err(503, "admin_off");
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success || !checkPassword(body.data.password)) {
    console.warn(JSON.stringify({ level: "warn", msg: "admin login failed", ip: clientIp(req.headers) }));
    await new Promise((r) => setTimeout(r, 600));
    return err(401, "wrong_password");
  }
  const s = newSession();
  const res = NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  res.cookies.set(ADMIN_COOKIE, s.value, cookieOptions(s.maxAge));
  return res;
}
