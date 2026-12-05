import type { CaseEvent, CaseView, Finding, Lang, Level } from "./types";

type Row = Record<string, unknown> & {
  findings?: (Finding & { position: number })[];
  letters?: { level: Level; language: Lang; body: string; created_at: string }[];
  case_events?: CaseEvent[];
  complaints?: CaseView["complaints"];
};

/** Turn a `cases` row (with findings, letters and events) into what the Result page shows. */
export function rowToView(r: Row): CaseView {
  const findings = [...(r.findings ?? [])]
    .sort((a, b) => a.position - b.position)
    .map(({ rule, strength, key, title, explanation, quote, source_doc, page, params }) => ({ rule, strength, key, title, explanation, quote, source_doc, page, ...(params ? { params } : {}) }));
  const letters = [...(r.letters ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const letter = letters.find((l) => l.language === r.language && l.level === "company") ?? letters[0] ?? null;
  return {
    id: r.id as string,
    is_sample: Boolean(r.is_sample),
    slug: (r.slug as string) ?? undefined,
    status: r.status as CaseView["status"],
    language: (r.language as Lang) ?? "en",
    verdict: (r.verdict as CaseView["verdict"]) ?? null,
    insurer: (r.insurer as string) ?? null,
    patient: (r.patient as string) ?? null,
    policy_number: (r.policy_number as string) ?? null,
    claim_number: (r.claim_number as string) ?? null,
    treatment: (r.treatment as string) ?? null,
    claimed_amount: r.claimed_amount === null || r.claimed_amount === undefined ? null : Number(r.claimed_amount),
    approved_amount: r.approved_amount === null || r.approved_amount === undefined ? null : Number(r.approved_amount),
    disputed_amount: r.disputed_amount === null || r.disputed_amount === undefined ? null : Number(r.disputed_amount),
    rejection_date: (r.rejection_date as string) ?? null,
    grievance_email: (r.grievance_email as string) ?? null,
    reason_type: (r.reason_type as CaseView["reason_type"]) ?? null,
    reason_confidence: (r.reason_confidence as number) ?? null,
    needs_check: Boolean(r.needs_check),
    findings,
    explanation: (r.explanation as CaseView["explanation"]) ?? null,
    letter: letter ? { level: letter.level, language: letter.language, body: letter.body } : null,
    events: [...(r.case_events ?? [])].map((e) => ({ type: e.type, happened_on: e.happened_on })).sort((a, b) => a.happened_on.localeCompare(b.happened_on)),
    files: (r.files as string[]) ?? [],
    docs: (r.docs as CaseView["docs"]) ?? [],
    created_at: r.created_at as string,
    error: (r.error as string) ?? null,
    complaints: [...(r.complaints ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at)),
  };
}

export const CASE_SELECT = "*, findings(*), letters(level, language, body, created_at), case_events(type, happened_on), complaints(level, recipient, status, created_at)";
