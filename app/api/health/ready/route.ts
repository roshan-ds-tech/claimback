import { NextResponse } from "next/server";
import { isReady } from "@/lib/health";

export const dynamic = "force-dynamic";

/** Readiness: 503 takes this replica out of the load balancer (Kubernetes Service, nginx) until it recovers. */
export async function GET() {
  const ok = await isReady().catch(() => false);
  return NextResponse.json({ status: ok ? "ready" : "not_ready" }, { status: ok ? 200 : 503, headers: { "cache-control": "no-store" } });
}
