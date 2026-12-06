import "server-only";
import { z } from "zod";
import { INLINE_LIMIT_BYTES } from "@/lib/infra/filetype";
import { DOC_KINDS, isDocKind, REASON_TYPES, type DocKind, type Extracted } from "@/lib/types";
import { client, generate, sleep } from "./client";
import { NULLABLE_BOOL, NULLABLE_INT, NULLABLE_STRING, STRING, nullableEnum, quoteSchema } from "./schema";

/** Big photo sets go through Google's Files API: upload limit, then poll until Google has processed them. */
const FILE_UPLOAD_TIMEOUT_MS = 60_000;
const FILE_POLLS = 20;
const FILE_POLL_MS = 1000;
/** Reading a whole claim file (several documents) can take a while. */
const READ_TIMEOUT_MS = 150_000;

/** One piece of the prompt: a label, a file inline, or a file uploaded to Google. */
type Part = {
  text?: string;
  inlineData?: { mimeType: string; data: string };
  fileData?: { fileUri: string; mimeType: string };
};

/** Uploads big files through the Files API (inline data is limited to ~20 MB per request). Returns parts + cleanup. */
async function toParts(files: ExtractInput): Promise<{ parts: Part[]; cleanup: () => Promise<void> }> {
  const total = files.reduce((n, f) => n + f.data.length, 0);
  const uploaded: string[] = [];
  const parts: Part[] = [];
  for (const f of files) {
    parts.push({ text: `--- ${f.kind.toUpperCase()} (${f.name}) ---` });
    if (total <= INLINE_LIMIT_BYTES) {
      parts.push({ inlineData: { mimeType: f.mimeType, data: f.data.toString("base64") } });
      continue;
    }
    const blob = new Blob([new Uint8Array(f.data)], { type: f.mimeType });
    let file = await client().files.upload({
      file: blob,
      config: { mimeType: f.mimeType, abortSignal: AbortSignal.timeout(FILE_UPLOAD_TIMEOUT_MS) },
    });
    if (file.name) uploaded.push(file.name);
    for (let i = 0; i < FILE_POLLS && file.state === "PROCESSING" && file.name; i++) {
      await sleep(FILE_POLL_MS);
      file = await client().files.get({ name: file.name });
    }
    if (file.state === "FAILED" || !file.uri) throw new Error("file processing failed");
    parts.push({ fileData: { fileUri: file.uri, mimeType: file.mimeType ?? f.mimeType } });
  }
  return {
    parts,
    cleanup: async () => {
      await Promise.allSettled(uploaded.map((name) => client().files.delete({ name })));
    },
  };
}

/**
 * The JSON schema Gemini must answer in. It is written out by hand on purpose: it is part of the prompt, and its
 * exact wording (descriptions, nullable types) shapes what the model returns. toExtracted() below then checks every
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
    decision: nullableEnum(["full_rejection", "partial_cut"]),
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
    cause_from_hospital: nullableEnum(["accident", "illness", "unknown"]),
    illness_cited: {
      ...NULLABLE_STRING,
      description: "The earlier illness the insurer names, if any, e.g. 'diabetes'",
    },
    diagnosis_relation: {
      ...nullableEnum(["related", "unrelated", "unclear"]),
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

const EXTRACT_PROMPT = `You read Indian health-insurance documents for ClaimBack.
The files are labelled before each one: LETTER (the rejection or settlement letter), POLICY, DISCHARGE (discharge summary), BILL (itemised hospital bill).
Return JSON that matches the schema.
Rules:
- Quote, never paraphrase, in every "text", "their_words", "letter_reason_text" and evidence field. Copy words exactly.
- Use null when a fact is not in the documents. Never guess.
- Dates as YYYY-MM-DD. Amounts as integer rupees (no commas, no symbol).
- policy_first_start_date is the first day of continuous cover, often called "first inception" or "continuous since".
- evidence.policy_start is the exact line that shows when cover started. evidence.diagnosis is the exact diagnosis line from the discharge summary. evidence.letter_reason is the exact reason line from the letter.
- page numbers start at 1 within each document.
- policy_text_chunks: quote the clauses most relevant to claims (exclusions, waiting periods, room rent, disclosure, moratorium), with clause numbers in "ref".
- page_texts: transcribe only the pages that contain your evidence quotes or policy_text_chunks (at most 6), so the user can see the line in context.
- If a BILL is given: when the letter has no claimed amount, claimed_amount is the bill's final total. Set cut_applied_to_whole_bill to true when the letter's deduction was applied to pharmacy, implants or consumables as well as room-linked charges.
- If a document was not provided, list it in missing_documents.
- Do not decide whether the rejection is fair. Only read.`;

const ExtractZ = z
  .object({
    readable: z.boolean().catch(true),
    page_texts: z.array(z.object({ doc: z.enum(DOC_KINDS), page: z.number().int(), text: z.string() })).catch([]),
  })
  .passthrough();

export type ExtractInput = { kind: DocKind; mimeType: string; data: Buffer; name: string }[];
export type ExtractResult = {
  extracted: Extracted;
  pages: { doc: DocKind; page: number; text: string }[];
  readable: boolean;
};

const isoOrNull = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const intOrNull = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);

export async function extractDocuments(files: ExtractInput): Promise<ExtractResult> {
  const { parts: fileParts, cleanup } = await toParts(files);
  let res;
  try {
    res = await generate(
      {
        contents: [{ role: "user", parts: [{ text: EXTRACT_PROMPT }, ...fileParts] }],
        config: { responseMimeType: "application/json", responseJsonSchema: EXTRACT_SCHEMA, temperature: 0 },
      },
      READ_TIMEOUT_MS,
      "extract",
    );
  } finally {
    await cleanup(); // nothing is left on Google's side either
  }
  const raw = JSON.parse(res.text ?? "{}");
  const base = ExtractZ.parse(raw);
  const extracted = toExtracted(raw);
  return {
    extracted,
    pages: base.page_texts,
    readable: base.readable && Boolean(extracted.letter_reason_text || extracted.stated_reasons.length),
  };
}

// ---------- Readers for Gemini's raw JSON: anything of the wrong shape becomes null (or empty) ----------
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

const decisionOf = oneOf(["full_rejection", "partial_cut"] as const);
const causeOf = oneOf(["illness", "accident", "unknown"] as const);
const relationOf = oneOf(["unrelated", "related", "unclear"] as const);

/** Gemini's raw JSON → our facts: only ISO dates, whole-rupee amounts, known reason types and non-empty quotes survive. */
function toExtracted(raw: unknown): Extracted {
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
