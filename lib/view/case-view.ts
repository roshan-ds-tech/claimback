import type { CaseEvent, CaseStatus, CaseView, Finding, Lang, Level } from "@/lib/types";

/** What `CASE_SELECT` returns for one case. Postgres `numeric` columns arrive as strings. */
export type CaseRow = {
  id: string;
  is_sample: boolean | null;
  slug: string | null;
  status: CaseStatus;
  language: Lang | null;
  verdict: CaseView["verdict"];
  insurer: string | null;
  patient: string | null;
  policy_number: string | null;
  claim_number: string | null;
  treatment: string | null;
  claimed_amount: number | string | null;
  approved_amount: number | string | null;
  disputed_amount: number | string | null;
  rejection_date: string | null;
  grievance_email: string | null;
  reason_type: CaseView["reason_type"];
  reason_confidence: number | null;
  needs_check: boolean | null;
  explanation: CaseView["explanation"];
  files: string[] | null;
  docs: CaseView["docs"] | null;
  created_at: string;
  error: string | null;
  findings: (Finding & { position: number })[] | null;
  letters: { level: Level; language: Lang; body: string; created_at: string }[] | null;
  case_events: CaseEvent[] | null;
  complaints: CaseView["complaints"] | null;
};

export const CASE_SELECT =
  "*, findings(*), letters(level, language, body, created_at), case_events(type, happened_on), complaints(level, recipient, status, created_at)";

const toNumber = (v: number | string | null) => (v === null ? null : Number(v));
const newestFirst = (a: { created_at: string }, b: { created_at: string }) => b.created_at.localeCompare(a.created_at);

/** Findings in the order the engine produced them, without the database's bookkeeping columns. */
function orderedFindings(rows: CaseRow["findings"]): Finding[] {
  return [...(rows ?? [])]
    .sort((a, b) => a.position - b.position)
    .map(({ rule, strength, key, title, explanation, quote, source_doc, page, params }) => ({
      rule,
      strength,
      key,
      title,
      explanation,
      quote,
      source_doc,
      page,
      ...(params ? { params } : {}),
    }));
}

/** The latest letter to the insurer in the case's language, else the latest letter of any kind. */
function currentLetter(rows: CaseRow["letters"], language: Lang | null): CaseView["letter"] {
  const letters = [...(rows ?? [])].sort(newestFirst);
  const l = letters.find((x) => x.language === language && x.level === "company") ?? letters[0];
  return l ? { level: l.level, language: l.language, body: l.body } : null;
}

/** Turn a `cases` row (with findings, letters and events) into what the result page shows. */
export function rowToView(r: CaseRow): CaseView {
  return {
    id: r.id,
    is_sample: Boolean(r.is_sample),
    slug: r.slug ?? undefined,
    status: r.status,
    language: r.language ?? "en",
    verdict: r.verdict,
    insurer: r.insurer,
    patient: r.patient,
    policy_number: r.policy_number,
    claim_number: r.claim_number,
    treatment: r.treatment,
    claimed_amount: toNumber(r.claimed_amount),
    approved_amount: toNumber(r.approved_amount),
    disputed_amount: toNumber(r.disputed_amount),
    rejection_date: r.rejection_date,
    grievance_email: r.grievance_email,
    reason_type: r.reason_type,
    reason_confidence: r.reason_confidence,
    needs_check: Boolean(r.needs_check),
    findings: orderedFindings(r.findings),
    explanation: r.explanation,
    letter: currentLetter(r.letters, r.language),
    events: [...(r.case_events ?? [])]
      .map((e) => ({ type: e.type, happened_on: e.happened_on }))
      .sort((a, b) => a.happened_on.localeCompare(b.happened_on)),
    files: r.files ?? [],
    docs: r.docs ?? [],
    created_at: r.created_at,
    error: r.error,
    complaints: [...(r.complaints ?? [])].sort(newestFirst),
  };
}
