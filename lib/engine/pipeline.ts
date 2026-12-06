import "server-only";
import { must } from "@/lib/infra/db";
import { ENGINE_VERSION } from "@/lib/infra/env";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isLang } from "@/lib/i18n/dict";
import type { CaseStatus, Lang } from "@/lib/types";
import { loadUploads } from "./pipeline/uploads";
import { readDocuments, UnreadableError } from "./pipeline/read";
import { prepareFacts } from "./pipeline/prepare";
import { decide } from "./pipeline/decide";
import { saveDecision, keptPages } from "./pipeline/save";
import { explain } from "./pipeline/explain";

export { UnreadableError };
export type AnalysisStage = Extract<CaseStatus, "reading" | "checking" | "writing" | "done" | "error">;

/** Runs one case end to end: read → decide → explain, reporting each stage as it starts. */
export async function analyzeCase(
  caseId: string,
  onStage: (s: AnalysisStage, extra?: Record<string, unknown>) => void | Promise<void>,
) {
  const sb = supabaseAdmin();
  const t0 = Date.now();
  const setStatus = async (status: AnalysisStage, extra: Record<string, unknown> = {}) => {
    must(
      await sb
        .from("cases")
        .update({ status, ...extra })
        .eq("id", caseId),
      "save status",
    );
    await onStage(status, extra);
  };
  const { data: c, error } = await sb.from("cases").select("*").eq("id", caseId).single();
  if (error || !c) throw new Error("case not found");
  const lang: Lang = isLang(c.language) ? c.language : "en";

  await setStatus("reading");
  const { files, removeAll } = await loadUploads(sb, caseId);
  const ex = await readDocuments(caseId, files, removeAll);
  if (!ex.readable) throw new UnreadableError("unreadable");
  const { x, pages } = prepareFacts(ex, c);

  await setStatus("checking");
  const decision = await decide(caseId, x);
  await saveDecision(sb, caseId, x, decision, keptPages(decision.findings, pages, files), files);

  await setStatus("writing", { verdict: decision.verdict });
  const { explanation, letter } = await explain(x, decision, lang, files);
  must(
    await sb.from("letters").insert({ case_id: caseId, level: "company", language: lang, body: letter }),
    "save letter",
  );
  const result = { explanation, status: "done", engine_version: ENGINE_VERSION, analysis_ms: Date.now() - t0 };
  must(await sb.from("cases").update(result).eq("id", caseId), "save result");
  await onStage("done", { verdict: decision.verdict });
  return { verdict: decision.verdict };
}
