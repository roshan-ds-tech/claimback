import { NextResponse } from "next/server";
import { isReady } from "@/lib/infra/health";

export const dynamic = "force-dynamic";

/** Readiness for uptime monitors and the post-deploy check in CI: 503 when the database or storage is down. */
export async function GET() {
  const ok = await isReady().catch(() => false);
  return NextResponse.json(
    { status: ok ? "ready" : "not_ready" },
    { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } },
  );
}
