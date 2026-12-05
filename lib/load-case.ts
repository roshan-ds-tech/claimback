import "server-only";
import { CASE_SELECT, rowToView } from "./caseview";
import { getSample, sampleView } from "./samples";
import { hasSupabase, supabaseServer } from "./supabase/server";
import type { CaseView, Lang } from "./types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Samples come straight from our engine; real cases are read as the current user (RLS applies). */
export async function loadCase(id: string, lang: Lang): Promise<CaseView | null> {
  const sample = getSample(id);
  if (sample) return sampleView(sample, lang);
  if (!UUID.test(id) || !hasSupabase()) return null;
  const sb = await supabaseServer();
  const { data } = await sb.from("cases").select(CASE_SELECT).eq("id", id).maybeSingle();
  return data ? rowToView(data) : null;
}
