import { NextResponse, type NextRequest } from "next/server";
import { err } from "@/lib/api";
import { sendEscalationReminders } from "@/lib/reminders";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** Daily: delete leftover uploads (older than 1 hour) and anonymous cases older than 30 days, and send escalation reminders. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return err(401, "unauthorized");
  const sb = supabaseAdmin();
  let files = 0;
  const { data: folders } = await sb.storage.from("uploads").list("", { limit: 1000 });
  for (const f of folders ?? []) {
    const { data: objs } = await sb.storage.from("uploads").list(f.name, { limit: 100 });
    const old = (objs ?? []).filter((o) => Date.parse(o.created_at ?? "") < Date.now() - 3_600_000);
    if (old.length) {
      await sb.storage.from("uploads").remove(old.map((o) => `${f.name}/${o.name}`));
      files += old.length;
    }
  }
  const cutoff = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const { data: gone } = await sb.from("cases").delete().eq("is_sample", false).lt("created_at", cutoff).select("id");
  // Cases stuck mid-analysis for over an hour are marked as failed.
  await sb.from("cases").update({ status: "error", error: "timeout" }).in("status", ["new", "reading", "checking", "writing"]).lt("updated_at", new Date(Date.now() - 3_600_000).toISOString());
  await sb.from("telemetry").delete().lt("created_at", cutoff); // monitoring data is kept 30 days
  const reminders = await sendEscalationReminders().catch(() => ({ checked: 0, sent: 0 }));
  return NextResponse.json({ files_removed: files, cases_removed: gone?.length ?? 0, reminders });
}
