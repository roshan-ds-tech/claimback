export const REASON_TYPES = [
  "non_disclosure",
  "ped_waiting",
  "initial_waiting",
  "exclusion",
  "room_rent_proportionate",
  "non_payable_items",
  "missing_documents",
  "not_medically_necessary",
  "other",
] as const;
export type ReasonType = (typeof REASON_TYPES)[number];

export const LANGS = ["en", "kn", "hi"] as const;
export type Lang = (typeof LANGS)[number];

export const DOC_KINDS = ["letter", "policy", "discharge", "bill"] as const;
export type DocKind = (typeof DOC_KINDS)[number];

export const DECISIONS = ["full_rejection", "partial_cut"] as const;

export const CAUSES = ["accident", "illness", "unknown"] as const;

export const DIAGNOSIS_RELATIONS = ["related", "unrelated", "unclear"] as const;

export type Quote = { doc: DocKind; page: number | null; text: string };

/** What Gemini reads out of the documents: the facts and exact quotes the rules engine needs. */
export type Extracted = {
  insurer: string | null;
  grievance_contact: { email: string | null; phone: string | null };
  policy_number: string | null;
  claim_number: string | null;
  patient_name: string | null;
  policy_first_start_date: string | null;
  continuous_cover_months: number | null;
  admission_date: string | null;
  discharge_date: string | null;
  rejection_letter_date: string | null;
  claimed_amount: number | null;
  approved_amount: number | null;
  decision: (typeof DECISIONS)[number] | null;
  stated_reasons: { reason_type: ReasonType; their_words: string; clause_cited: string | null }[];
  diagnosis_from_hospital: string | null;
  cause_from_hospital: (typeof CAUSES)[number] | null;
  /** The old illness the insurer names, e.g. "diabetes". */
  illness_cited: string | null;
  /** Gemini's judgement of how the treated condition relates to the illness cited. Code applies it (R4). */
  diagnosis_relation: (typeof DIAGNOSIS_RELATIONS)[number] | null;
  fraud_alleged: boolean;
  ped_waiting_months_in_policy: number | null;
  accidents_exempt_from_initial_waiting: boolean | null;
  /** For room-rent cuts: did they cut every item on the bill by the same share? */
  cut_applied_to_whole_bill: boolean | null;
  /** Room-rent limit per day allowed by the policy schedule, and the limit the insurer actually used. */
  room_rent_limit_per_day: number | null;
  room_rent_limit_applied: number | null;
  room_rent_limit_quote: Quote | null;
  /** For exclusions: does the treatment match the exclusion they quote? */
  exclusion_matches_diagnosis: boolean | null;
  letter_reason_text: string | null;
  policy_text_chunks: { ref: string | null; page: number | null; text: string }[];
  evidence: {
    letter_reason: Quote | null;
    policy_start: Quote | null;
    diagnosis: Quote | null;
  };
  missing_documents: string[];
  treatment: string | null;
};

export type Strength = "strong" | "check" | "valid";
export type Verdict = "strong" | "worth" | "valid";
/** A case without a verdict yet is treated as worth appealing (never as valid). */
export const verdictOrDefault = (v: Verdict | null | undefined): Verdict => v ?? "worth";

export type RuleId = "R1" | "R2" | "R3" | "R4" | "R5" | "R6" | "R7" | "R8" | "R0";

export type Finding = {
  rule: RuleId;
  strength: Strength;
  /** Stable key used to pick translated copy and letter lines. */
  key: string;
  title: string;
  explanation: string;
  quote: string | null;
  source_doc: DocKind | null;
  page: number | null;
  /** Values used to fill translated copy (lib/content/copy.ts). */
  params?: Record<string, string | number>;
};

export type ClauseMatch = { ref: string | null; page: number | null; text: string; similarity: number };

/** Where a complaint goes: the insurer, then IRDAI (Bima Bharosa), then the Insurance Ombudsman. */
export const LEVELS = ["company", "bima_bharosa", "ombudsman"] as const;
export type Level = (typeof LEVELS)[number];

export const EVENT_TYPES = ["sent_to_company", "reply_received", "sent_to_irdai", "sent_to_ombudsman"] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export type CaseEvent = { type: EventType; happened_on: string };

export type CaseStatus = "new" | "reading" | "checking" | "writing" | "done" | "error";

export type Explanation = {
  sentence: string;
  meaning: string;
  reasons: { key: string; title: string; body: string }[];
  terms: { word: string; meaning: string }[];
};

/** Everything the Result page needs. Sample cases and real cases share this shape. */
export type CaseView = {
  id: string;
  is_sample: boolean;
  slug?: string;
  status: CaseStatus;
  language: Lang;
  verdict: Verdict | null;
  insurer: string | null;
  patient: string | null;
  policy_number: string | null;
  claim_number: string | null;
  treatment: string | null;
  claimed_amount: number | null;
  approved_amount: number | null;
  disputed_amount: number | null;
  rejection_date: string | null;
  grievance_email: string | null;
  reason_type: ReasonType | null;
  reason_confidence: number | null;
  needs_check: boolean;
  findings: Finding[];
  explanation: Explanation | null;
  letter: { level: Level; language: Lang; body: string } | null;
  events: CaseEvent[];
  files: string[];
  docs: { kind: DocKind; name: string; pages: { page: number; text: string }[] }[];
  created_at: string;
  error?: string | null;
  /** Complaints filed from ClaimBack for this case, newest first. */
  complaints?: { level: Level; recipient: string; status: "sent" | "demo" | "failed"; created_at: string }[];
};

// ---------- Narrowing values read from the database (text columns with check constraints) ----------
const oneOf =
  <T extends string>(values: readonly T[]) =>
  (v: unknown): v is T =>
    typeof v === "string" && (values as readonly string[]).includes(v);
export const isVerdict = oneOf<Verdict>(["strong", "worth", "valid"]);
export const isEventType = oneOf(EVENT_TYPES);
export const isDocKind = oneOf(DOC_KINDS);

/** Tracker events from the database; any unknown type is left out. */
export const toCaseEvents = (rows: { type: string; happened_on: string }[] | null): CaseEvent[] =>
  (rows ?? []).flatMap((r) => (isEventType(r.type) ? [{ type: r.type, happened_on: r.happened_on }] : []));
