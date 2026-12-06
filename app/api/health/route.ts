import { NextResponse } from "next/server";
import { healthReport } from "@/lib/infra/health";

export const dynamic = "force-dynamic";

/** Status page for people and monitors: dependency checks, circuit states, cache hit rates, which region answered. No secrets. */
export async function GET() {
  return NextResponse.json(await healthReport(), { headers: { "cache-control": "no-store" } });
}
