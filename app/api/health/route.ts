import { NextResponse } from "next/server";
import { ENGINE_VERSION, features } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/** Liveness and readiness: which parts are configured and whether the database and classifier data answer. No secrets. */
export async function GET() {
  const f = features();
  const checks: Record<string, "ok" | "off" | "fail"> = { gemini: f.gemini ? "ok" : "off", database: "off", classifier: "off", storage: "off" };
  if (f.serverDb) {
    const sb = supabaseAdmin();
    const [db, ex, st] = await Promise.all([
      sb.from("cases").select("id", { count: "exact", head: true }),
      sb.from("reason_examples").select("id", { count: "exact", head: true }),
      sb.storage.getBucket("uploads"),
    ]);
    checks.database = db.error ? "fail" : "ok";
    checks.classifier = ex.error ? "fail" : (ex.count ?? 0) >= 90 ? "ok" : "fail";
    checks.storage = st.error ? "fail" : st.data?.public === false ? "ok" : "fail";
  }
  const ready = Object.values(checks).every((v) => v === "ok");
  return NextResponse.json(
    { status: ready ? "ready" : "degraded", engine: ENGINE_VERSION, checks, samples: "ok" },
    { status: 200, headers: { "cache-control": "no-store" } },
  );
}
