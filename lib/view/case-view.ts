import { z } from "zod";
import type { Tables } from "@/lib/supabase/database.types";
import { LANGS, LEVELS, REASON_TYPES, toCaseEvents, isVerdict, type CaseView, type Finding } from "@/lib/types";
import { StoredDocumentZ, PositionedFindingZ, readRows } from "./stored-case";

type Amount = number | string | null;
/** Selected database columns, including numeric strings and nulls from older rows. */
export type CaseRow = Pick<
  Tables<"cases">,
  | "id"
  | "slug"
  | "status"
  | "insurer"
  | "patient"
  | "policy_number"
  | "claim_number"
  | "treatment"
  | "rejection_date"
  | "grievance_email"
  | "reason_type"
  | "reason_confidence"
  | "explanation"
  | "verdict"
  | "created_at"
  | "error"
> & {
  language: Tables<"cases">["language"] | null;
  is_sample: boolean | null;
  needs_check: boolean | null;
  files: string[] | null;
  claimed_amount: Amount;
  approved_amount: Amount;
  disputed_amount: Amount;
  docs: unknown;
  findings: unknown;
  letters: Pick<Tables<"letters">, "level" | "language" | "body" | "created_at">[] | null;
  case_events: Pick<Tables<"case_events">, "type" | "happened_on">[] | null;
  complaints: Pick<Tables<"complaints">, "level" | "recipient" | "status" | "created_at">[] | null;
};

const LanguageZ = z.enum(LANGS);
const LevelZ = z.enum(LEVELS);
const StatusZ = z.enum(["new", "reading", "checking", "writing", "done", "error"]);
const ReasonZ = z.enum(REASON_TYPES);
const ExplanationZ = z.object({
  sentence: z.string(),
  meaning: z.string(),
  reasons: z.array(z.object({ key: z.string(), title: z.string(), body: z.string() })),
  terms: z.array(z.object({ word: z.string(), meaning: z.string() })),
});
const ComplaintZ = z.object({
  level: LevelZ,
  recipient: z.string(),
  status: z.enum(["sent", "demo", "failed"]),
  created_at: z.string(),
});

export const CASE_SELECT =
  "*, findings(*), letters(level, language, body, created_at), case_events(type, happened_on), complaints(level, recipient, status, created_at)";

const toNumber = (v: number | string | null) => (v === null ? null : Number(v));
const newestFirst = (a: { created_at: string }, b: { created_at: string }) => b.created_at.localeCompare(a.created_at);

/** Findings in the order the engine produced them, without the database's bookkeeping columns. */
function orderedFindings(rows: CaseRow["findings"]): Finding[] {
  return readRows(PositionedFindingZ, rows)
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
function currentLetter(rows: CaseRow["letters"], language: string | null): CaseView["letter"] {
  const letters = [...(rows ?? [])].sort(newestFirst);
  const l = letters.find((x) => x.language === language && x.level === "company") ?? letters[0];
  return l ? { level: LevelZ.parse(l.level), language: LanguageZ.parse(l.language), body: l.body } : null;
}

/** Turn a `cases` row (with findings, letters and events) into what the result page shows. */
export function rowToView(r: CaseRow): CaseView {
  return {
    id: r.id,
    is_sample: Boolean(r.is_sample),
    slug: r.slug ?? undefined,
    status: StatusZ.parse(r.status),
    language: LanguageZ.safeParse(r.language).data ?? "en",
    verdict: isVerdict(r.verdict) ? r.verdict : null,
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
    reason_type: ReasonZ.safeParse(r.reason_type).data ?? null,
    reason_confidence: r.reason_confidence,
    needs_check: Boolean(r.needs_check),
    findings: orderedFindings(r.findings),
    explanation: ExplanationZ.safeParse(r.explanation).data ?? null,
    letter: currentLetter(r.letters, r.language),
    events: toCaseEvents(r.case_events).sort((a, b) => a.happened_on.localeCompare(b.happened_on)),
    files: r.files ?? [],
    docs: readRows(StoredDocumentZ, r.docs),
    created_at: r.created_at,
    error: r.error,
    complaints: readRows(ComplaintZ, r.complaints).sort(newestFirst),
  };
}
