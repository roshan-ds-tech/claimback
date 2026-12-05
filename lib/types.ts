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

export type Lang = "en" | "kn" | "hi";
export const LANGS: Lang[] = ["en", "kn", "hi"];

export type DocKind = "letter" | "policy" | "discharge" | "bill";

export type Quote = { doc: DocKind; page: number | null; text: string };

/** What Gemini reads out of the documents (DESIGN.md §8 Step 1, plus the extra facts the rules need). */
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
  decision: "full_rejection" | "partial_cut" | null;
  stated_reasons: { reason_type: ReasonType; their_words: string; clause_cited: string | null }[];
  diagnosis_from_hospital: string | null;
  cause_from_hospital: "accident" | "illness" | "unknown" | null;
  /** The old illness the insurer names, e.g. "diabetes". */
  illness_cited: string | null;
  /** Gemini's judgement of how the treated condition relates to the illness cited. Code applies it (R4). */
  diagnosis_relation: "related" | "unrelated" | "unclear" | null;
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
  /** Values used to fill translated copy (lib/copy.ts). */
  params?: Record<string, string | number>;
};

export type ClauseMatch = { ref: string | null; page: number | null; text: string; similarity: number };

export type Level = "company" | "bima_bharosa" | "ombudsman";

export type EventType = "sent_to_company" | "reply_received" | "sent_to_irdai" | "sent_to_ombudsman";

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
