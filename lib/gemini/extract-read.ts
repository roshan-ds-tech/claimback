import {
  DECISIONS,
  CAUSES,
  DIAGNOSIS_RELATIONS,
  DOC_KINDS,
  REASON_TYPES,
  isDocKind,
  type Extracted,
} from "@/lib/types";

const isoOrNull = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const intOrNull = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);

type Raw = Record<string, unknown>;
const asObject = (v: unknown): Raw => (typeof v === "object" && v !== null ? (v as Raw) : {});
const text = (v: unknown) => (typeof v === "string" ? v : null);
const bool = (v: unknown) => (typeof v === "boolean" ? v : null);
const oneOf =
  <T extends string>(values: readonly T[]) =>
  (v: unknown): T | null =>
    typeof v === "string" && (values as readonly string[]).includes(v) ? (v as T) : null;
const list = (v: unknown): Raw[] => (Array.isArray(v) ? v.map(asObject) : []);
const MAX_POLICY_CHUNKS = 25;

/** An exact quote with where it came from; empty quotes are dropped. */
function quoteOf(v: unknown): Extracted["evidence"]["letter_reason"] {
  const o = asObject(v);
  const t = text(o.text)?.trim();
  return t ? { doc: oneOf(DOC_KINDS)(o.doc) ?? "letter", page: intOrNull(o.page), text: t } : null;
}

const decisionOf = oneOf(DECISIONS);
const causeOf = oneOf(CAUSES);
const relationOf = oneOf(DIAGNOSIS_RELATIONS);

/** Gemini's raw JSON → our facts: only ISO dates, whole-rupee amounts, known reason types and non-empty quotes survive. */
export function toExtracted(raw: unknown): Extracted {
  const r = asObject(raw);
  const ev = asObject(r.evidence);
  const contact = asObject(r.grievance_contact);
  return {
    insurer: text(r.insurer),
    grievance_contact: { email: text(contact.email), phone: text(contact.phone) },
    policy_number: text(r.policy_number),
    claim_number: text(r.claim_number),
    patient_name: text(r.patient_name),
    policy_first_start_date: isoOrNull(r.policy_first_start_date),
    continuous_cover_months: intOrNull(r.continuous_cover_months),
    admission_date: isoOrNull(r.admission_date),
    discharge_date: isoOrNull(r.discharge_date),
    rejection_letter_date: isoOrNull(r.rejection_letter_date),
    claimed_amount: intOrNull(r.claimed_amount),
    approved_amount: intOrNull(r.approved_amount),
    decision: decisionOf(r.decision),
    stated_reasons: list(r.stated_reasons).flatMap((x) => {
      const reason_type = oneOf(REASON_TYPES)(x.reason_type);
      return reason_type
        ? [{ reason_type, their_words: text(x.their_words) ?? "", clause_cited: text(x.clause_cited) }]
        : [];
    }),
    diagnosis_from_hospital: text(r.diagnosis_from_hospital),
    cause_from_hospital: causeOf(r.cause_from_hospital),
    illness_cited: text(r.illness_cited),
    diagnosis_relation: relationOf(r.diagnosis_relation),
    fraud_alleged: r.fraud_alleged === true,
    ped_waiting_months_in_policy: intOrNull(r.ped_waiting_months_in_policy),
    accidents_exempt_from_initial_waiting: bool(r.accidents_exempt_from_initial_waiting),
    cut_applied_to_whole_bill: bool(r.cut_applied_to_whole_bill),
    room_rent_limit_per_day: intOrNull(r.room_rent_limit_per_day),
    room_rent_limit_applied: intOrNull(r.room_rent_limit_applied),
    room_rent_limit_quote: quoteOf(r.room_rent_limit_quote),
    exclusion_matches_diagnosis: bool(r.exclusion_matches_diagnosis),
    letter_reason_text: text(r.letter_reason_text),
    policy_text_chunks: list(r.policy_text_chunks)
      .map((c) => ({ ref: text(c.ref), page: intOrNull(c.page), text: text(c.text)?.trim() ?? "" }))
      .filter((c) => c.text)
      .slice(0, MAX_POLICY_CHUNKS),
    evidence: {
      letter_reason: quoteOf(ev.letter_reason),
      policy_start: quoteOf(ev.policy_start),
      diagnosis: quoteOf(ev.diagnosis),
    },
    missing_documents: Array.isArray(r.missing_documents) ? r.missing_documents.filter(isDocKind) : [],
    treatment: text(r.treatment),
  };
}
