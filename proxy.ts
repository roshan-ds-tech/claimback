import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { decide } from "@/lib/infra/gateway";
import { rateHeaders } from "@/lib/infra/ratelimit";
import { instanceId } from "@/lib/infra/services";
import { env } from "@/lib/infra/env";

const RID = /^[A-Za-z0-9._:-]{6,128}$/;

/**
 * The network edge of the app.
 *  · /api/*  → API gateway (lib/infra/gateway.ts): routing, /api/v1 versioning, method and body-size checks, per-IP rate limits.
 *  · every request → a request id (kept if the caller sent a valid one) and a fresh Supabase session cookie.
 */
export async function proxy(request: NextRequest) {
  const t0 = performance.now();
  const incoming = request.headers.get("x-request-id");
  const rid = incoming && RID.test(incoming) ? incoming : crypto.randomUUID();
  const headers = new Headers(request.headers);
  headers.set("x-request-id", rid);

  const path = request.nextUrl.pathname;
  const extra: Record<string, string> = { "x-request-id": rid, "x-served-by": instanceId() };
  let rewrite: string | null = null;

  if (path.startsWith("/api/")) {
    const d = decide(request.method, path, request.headers);
    if (!d.ok) {
      const res =
        d.status === 204
          ? new NextResponse(null, { status: 204 })
          : NextResponse.json({ error: d.error, rid }, { status: d.status });
      for (const [k, v] of Object.entries({ ...extra, ...d.headers, "cache-control": "no-store" }))
        res.headers.set(k, v);
      return res;
    }
    if (d.rate) Object.assign(extra, rateHeaders(d.rate));
    rewrite = d.rewrite;
    // Health probes and cron need no user session.
    if (d.route.cls === "ops") return finish(NextResponse.next({ request: { headers } }), extra, t0);
  }

  const forward = () =>
    rewrite
      ? NextResponse.rewrite(new URL(rewrite + request.nextUrl.search, request.url), { request: { headers } })
      : NextResponse.next({ request: { headers } });

  let response = forward();
  const { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_ANON_KEY: key } = env();
  if (url && key) {
    const sb = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          headers.set("cookie", request.cookies.toString());
          response = forward();
          list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    // Only keeps the session cookie fresh: getSession() reads the cookie and calls Supabase only when the
    // access token has expired. Authorisation happens later (getUser() in API writes, RLS in every query).
    await sb.auth.getSession();
  }
  return finish(response, extra, t0);
}

function finish(res: NextResponse, extra: Record<string, string>, t0: number) {
  for (const [k, v] of Object.entries(extra)) res.headers.set(k, v);
  res.headers.set("server-timing", `gateway;dur=${(performance.now() - t0).toFixed(1)}`);
  return res;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|samples/|.*\\.(?:svg|png|jpg|jpeg|webp|pdf|ico|webmanifest|txt|xml)$).*)",
  ],
};
