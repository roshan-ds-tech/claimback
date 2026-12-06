import type { ExtractResult } from "@/lib/gemini";
import type { supabaseAdmin } from "@/lib/supabase/admin";
import { DOC_KINDS, type Extracted, type Finding } from "@/lib/types";
import { must } from "@/lib/infra/db";
import { disputedAmount } from "../rules";
import type { Decision } from "./decide";
import type { Upload } from "./uploads";

/** Only the pages a finding points to are kept, so "See the line" works after the files are gone. */
export function keptPages(findings: Finding[], pages: ExtractResult["pages"], files: Upload[]) {
  const wanted = new Set(findings.filter((f) => f.source_doc).map((f) => `${f.source_doc}:${f.page ?? 1}`));
  return DOC_KINDS.map((kind) => ({
    kind,
    name: files.find((f) => f.kind === kind)?.name ?? kind,
    pages: pages
      .filter((p) => p.doc === kind && wanted.has(`${kind}:${p.page}`))
      .map((p) => ({ page: p.page, text: p.text })),
  })).filter((d) => d.pages.length);
}

/** Store the ordered findings and case decision. */
export async function saveDecision(
  sb: ReturnType<typeof supabaseAdmin>,
  caseId: string,
  x: Extracted,
  d: Decision,
  docs: ReturnType<typeof keptPages>,
  files: Upload[],
) {
  must(await sb.from("findings").delete().eq("case_id", caseId), "clear findings");
  const rows = d.findings.map((f, i) => ({ case_id: caseId, position: i, ...f, params: f.params ?? null }));
  must(await sb.from("findings").insert(rows), "save findings");
  const saved = await sb
    .from("cases")
    .update({
      insurer: x.insurer,
      policy_number: x.policy_number,
      claim_number: x.claim_number,
      patient: x.patient_name,
      treatment: x.treatment ?? x.diagnosis_from_hospital,
      claimed_amount: x.claimed_amount,
      approved_amount: x.approved_amount,
      disputed_amount: disputedAmount(x.claimed_amount, x.approved_amount),
      rejection_date: x.rejection_letter_date,
      grievance_email: x.grievance_contact.email,
      verdict: d.verdict,
      reason_type: d.reasonType,
      reason_confidence: d.confidence,
      needs_check: !d.agrees,
      extracted: x,
      docs,
      files: files.map((f) => f.name),
    })
    .eq("id", caseId);
  must(saved, "save decision");
}
