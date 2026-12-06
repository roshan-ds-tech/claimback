import { DECISIONS, CAUSES, DIAGNOSIS_RELATIONS, DOC_KINDS, REASON_TYPES } from "@/lib/types";
import { NULLABLE_BOOL, NULLABLE_INT, NULLABLE_STRING, STRING, nullableEnum, quoteSchema } from "./schema";

/**
 * The JSON schema Gemini must answer in. It is written out by hand on purpose: it is part of the prompt, and its
 * exact wording (descriptions, nullable types) shapes what the model returns. The extraction reader then checks every
 * field of the answer against our own type, so a field the model gets wrong is dropped, never trusted.
 */
export const EXTRACT_SCHEMA = {
  type: "object",
  properties: {
    insurer: NULLABLE_STRING,
    grievance_contact: {
      type: "object",
      properties: { email: NULLABLE_STRING, phone: NULLABLE_STRING },
      required: ["email", "phone"],
    },
    policy_number: NULLABLE_STRING,
    claim_number: NULLABLE_STRING,
    patient_name: NULLABLE_STRING,
    policy_first_start_date: {
      ...NULLABLE_STRING,
      description: "YYYY-MM-DD, the first start of continuous cover (not the latest renewal)",
    },
    continuous_cover_months: NULLABLE_INT,
    admission_date: { ...NULLABLE_STRING, description: "YYYY-MM-DD" },
    discharge_date: { ...NULLABLE_STRING, description: "YYYY-MM-DD" },
    rejection_letter_date: { ...NULLABLE_STRING, description: "YYYY-MM-DD" },
    claimed_amount: { ...NULLABLE_INT, description: "Integer rupees" },
    approved_amount: { ...NULLABLE_INT, description: "Integer rupees, 0 if nothing was paid" },
    decision: nullableEnum(DECISIONS),
    stated_reasons: {
      type: "array",
      items: {
        type: "object",
        properties: {
          reason_type: { type: "string", enum: [...REASON_TYPES] },
          their_words: STRING,
          clause_cited: NULLABLE_STRING,
        },
        required: ["reason_type", "their_words", "clause_cited"],
      },
    },
    diagnosis_from_hospital: NULLABLE_STRING,
    cause_from_hospital: nullableEnum(CAUSES),
    illness_cited: {
      ...NULLABLE_STRING,
      description: "The earlier illness the insurer names, if any, e.g. 'diabetes'",
    },
    diagnosis_relation: {
      ...nullableEnum(DIAGNOSIS_RELATIONS),
      description:
        "Is the treated condition medically caused by the illness the insurer cites? null if no illness is cited",
    },
    fraud_alleged: {
      type: "boolean",
      description: "True only if the letter explicitly alleges fraud or deliberate concealment with proof",
    },
    ped_waiting_months_in_policy: NULLABLE_INT,
    accidents_exempt_from_initial_waiting: NULLABLE_BOOL,
    cut_applied_to_whole_bill: NULLABLE_BOOL,
    room_rent_limit_per_day: {
      ...NULLABLE_INT,
      description:
        "Room-rent limit per day in rupees allowed by the policy schedule (compute 1% of sum insured if stated that way)",
    },
    room_rent_limit_applied: {
      ...NULLABLE_INT,
      description: "Room-rent limit per day in rupees that the insurer applied, from the letter",
    },
    room_rent_limit_quote: quoteSchema,
    exclusion_matches_diagnosis: NULLABLE_BOOL,
    letter_reason_text: {
      ...NULLABLE_STRING,
      description: "The exact sentence(s) in the rejection letter that give the reason, quoted",
    },
    policy_text_chunks: {
      type: "array",
      description:
        "Up to 25 clauses from the policy document most relevant to this claim (exclusions, waiting periods, room rent, disclosure, moratorium), quoted exactly, with page numbers",
      items: {
        type: "object",
        properties: { ref: NULLABLE_STRING, page: NULLABLE_INT, text: STRING },
        required: ["ref", "page", "text"],
      },
    },
    evidence: {
      type: "object",
      properties: { letter_reason: quoteSchema, policy_start: quoteSchema, diagnosis: quoteSchema },
      required: ["letter_reason", "policy_start", "diagnosis"],
    },
    page_texts: {
      type: "array",
      description:
        "Only the pages that contain an evidence quote or a policy_text_chunk, transcribed exactly (at most 6 pages; personal numbers may be omitted)",
      items: {
        type: "object",
        properties: {
          doc: { type: "string", enum: [...DOC_KINDS] },
          page: { type: "integer" },
          text: STRING,
        },
        required: ["doc", "page", "text"],
      },
    },
    treatment: { ...NULLABLE_STRING, description: "Short plain name of the treatment, e.g. 'appendicitis surgery'" },
    missing_documents: { type: "array", items: { type: "string", enum: [...DOC_KINDS] } },
    readable: {
      type: "boolean",
      description: "False if the rejection letter is unreadable or is not an insurance letter",
    },
  },
  required: [
    "insurer",
    "grievance_contact",
    "policy_number",
    "claim_number",
    "patient_name",
    "policy_first_start_date",
    "continuous_cover_months",
    "admission_date",
    "discharge_date",
    "rejection_letter_date",
    "claimed_amount",
    "approved_amount",
    "decision",
    "stated_reasons",
    "diagnosis_from_hospital",
    "cause_from_hospital",
    "illness_cited",
    "diagnosis_relation",
    "fraud_alleged",
    "ped_waiting_months_in_policy",
    "accidents_exempt_from_initial_waiting",
    "cut_applied_to_whole_bill",
    "room_rent_limit_per_day",
    "room_rent_limit_applied",
    "room_rent_limit_quote",
    "exclusion_matches_diagnosis",
    "letter_reason_text",
    "policy_text_chunks",
    "evidence",
    "page_texts",
    "treatment",
    "missing_documents",
    "readable",
  ],
};
