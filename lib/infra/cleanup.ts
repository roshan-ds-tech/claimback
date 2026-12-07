import "server-only";
import { type supabaseAdmin } from "@/lib/supabase/admin";

const HOUR_MS = 3_600_000;
/** Uploads are deleted after reading; anything left this long (an abandoned upload) is removed. */
const STALE_UPLOAD_MS = HOUR_MS;
/** A case still mid-analysis after this long has failed. */
const STUCK_ANALYSIS_MS = HOUR_MS;
/** Anonymous cases and monitoring data are kept this long. */
export const RETENTION_DAYS = 30;
const FOLDERS_PER_RUN = 1000;
const FILES_PER_FOLDER = 100;

type Supabase = ReturnType<typeof supabaseAdmin>;

/** Removes uploads left behind by abandoned checks. Returns how many files were removed. */
export async function removeStaleUploads(sb: Supabase, now = Date.now()): Promise<number> {
  let removed = 0;
  const { data: folders } = await sb.storage.from("uploads").list("", { limit: FOLDERS_PER_RUN });
  for (const folder of folders ?? []) {
    const { data: objects } = await sb.storage.from("uploads").list(folder.name, { limit: FILES_PER_FOLDER });
    const stale = (objects ?? []).filter((o) => Date.parse(o.created_at ?? "") < now - STALE_UPLOAD_MS);
    if (!stale.length) continue;
    await sb.storage.from("uploads").remove(stale.map((o) => `${folder.name}/${o.name}`));
    removed += stale.length;
  }
  return removed;
}

/** Deletes anonymous cases past the retention period. Returns how many were deleted. */
export async function deleteExpiredCases(sb: Supabase, now = Date.now()): Promise<number> {
  const cutoff = new Date(now - RETENTION_DAYS * 24 * HOUR_MS).toISOString();
  const { data, error } = await sb.rpc("delete_expired_anonymous_cases", { p_cutoff: cutoff });
  if (error) throw new Error("case_retention_failed");
  return data ?? 0;
}

/** Marks analyses that never finished as failed, so the family sees "try again" instead of waiting forever. */
export async function failStuckAnalyses(sb: Supabase, now = Date.now()) {
  await sb
    .from("cases")
    .update({ status: "error", error: "timeout" })
    .in("status", ["new", "reading", "checking", "writing"])
    .lt("updated_at", new Date(now - STUCK_ANALYSIS_MS).toISOString());
}

/** Monitoring data is kept for the retention period only. */
export async function pruneTelemetry(sb: Supabase, now = Date.now()) {
  await sb
    .from("telemetry")
    .delete()
    .lt("created_at", new Date(now - RETENTION_DAYS * 24 * HOUR_MS).toISOString());
}
