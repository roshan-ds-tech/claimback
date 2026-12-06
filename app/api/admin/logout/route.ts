import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_COOKIE, cookieOptions } from "@/lib/admin/auth";
import { err, sameOrigin } from "@/lib/infra/api";

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return err(403, "cross_origin");
  const res = NextResponse.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  res.cookies.set(ADMIN_COOKIE, "", cookieOptions(0));
  return res;
}
