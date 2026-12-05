import "server-only";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { z } from "zod";
import { breaker } from "./breaker";
import { namedCache } from "./cache";
import { INLINE_LIMIT_BYTES } from "./filetype";
import { REASON_TYPES, type DocKind, type Extracted, type Finding, type Lang, type Level, type Verdict } from "./types";

/** Gemini reads documents and writes text. It never decides the verdict. */
export function geminiReady() {
  return Boolean(process.env.GEMINI_API_KEY);
}
let _client: GoogleGenAI | null = null;
function client() {
  _client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
  return _client;
}
/** Configured model first, then whatever this API key can actually use (discovered, cached for 6 hours). */
const modelCache = namedCache<string[]>("gemini-models", 1, 6 * 60 * 60_000);
const discoverFlashModels = () => modelCache.getOrLoad("flash", listFlashModels);
async function listFlashModels(): Promise<string[]> {
  const found: { name: string; score: number }[] = [];
  try {
    const pager = await client().models.list({ config: { pageSize: 100 } });
    for await (const m of pager) {
      const name = (m.name ?? "").replace(/^models\//, "");
      const actions = (m as { supportedActions?: string[] }).supportedActions ?? [];
      if (!/flash/.test(name) || /lite|image|tts|audio|live|embed|thinking|exp/.test(name)) continue;
      if (actions.length && !actions.includes("generateContent")) continue;
      const v = Number(/(\d+(?:\.\d+)?)/.exec(name)?.[1] ?? 0);
      found.push({ name, score: v * 10 + (/preview/.test(name) ? 0 : 5) + (/latest/.test(name) ? 1 : 0) });
    }
  } catch {
    // listing failed: fall through to known names
  }
  return [...new Set([...found.sort((a, b) => b.score - a.score).map((x) => x.name), "gemini-2.5-flash", "gemini-flash-latest"])];
}
const models = async () => [...new Set([process.env.GEMINI_MODEL, ...(await discoverFlashModels())].filter(Boolean) as string[])].slice(0, 4);

const RETRYABLE = new Set([408, 429, 500, 502, 503, 504]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const statusOf = (e: unknown) => (e as { status?: number; code?: number })?.status ?? (e as { code?: number })?.code;

type GenParams = Parameters<GoogleGenAI["models"]["generateContent"]>[0];

/**
 * Circuit breaker for Gemini: 5 failures (timeouts, 429, 5xx, network) within a minute open it for 30 s.
 * While open, calls fail at once and the pipeline uses its fallbacks (template explanation and letter)
 * instead of making every user wait through retries. 400/404 are about the request or model name, not
 * Gemini's health, so they don't count.
 */
const gemini = breaker("gemini", {
  failureThreshold: 5,
  windowMs: 60_000,
  cooldownMs: 30_000,
  isFailure: (e) => ![400, 401, 403, 404].includes(statusOf(e) ?? 0),
});
export const geminiCircuitOpen = () => gemini.snapshot().state === "open";

/**
 * generateContent with production guards: per-attempt timeout, up to 3 attempts with exponential backoff + jitter
 * on 408/429/5xx/network errors, and a fallback model when the configured one is unavailable (404).
 */
/** Reading and rewriting don't need deep reasoning: keep "thinking" minimal for speed (per model family). */
function thinkingFor(model: string) {
  if (/gemini-3/.test(model)) return { thinkingLevel: ThinkingLevel.MINIMAL };
  if (/2\.5-flash/.test(model)) return { thinkingBudget: 0 };
  return undefined;
}

/** Models that rejected our thinking setting (400): later calls skip it for them. */
const noThinking = new Set<string>();

/**
 * One request = one breaker outcome: retries and model fallbacks inside a request don't each count as a failure.
 * 400 with a thinking setting → same model again without it. 429 (quota is per model) or 404 → next model.
 */
async function generate(params: Omit<GenParams, "model">, timeoutMs: number, task: string) {
  return gemini.exec(() => generateOnce(params, timeoutMs, task));
}

async function generateOnce(params: Omit<GenParams, "model">, timeoutMs: number, task: string) {
  let last: unknown;
  const list = await models();
  for (const [mi, model] of list.entries()) {
    const isLast = mi === list.length - 1;
    for (let attempt = 0; attempt < 3; attempt++) {
      const t0 = Date.now();
      const thinking = noThinking.has(model) ? undefined : thinkingFor(model);
      try {
        const res = await client().models.generateContent({
          ...params,
          model,
          config: { ...params.config, ...(thinking ? { thinkingConfig: thinking } : {}), abortSignal: AbortSignal.timeout(timeoutMs) },
        });
        console.log(JSON.stringify({ level: "info", msg: "gemini", task, model, attempt, thinking: Boolean(thinking), ms: Date.now() - t0, tokens: res.usageMetadata?.totalTokenCount }));
        return res;
      } catch (e) {
        last = e;
        const st = statusOf(e);
        console.warn(JSON.stringify({ level: "warn", msg: "gemini failed", task, model, attempt, status: st ?? null, ms: Date.now() - t0, reason: String((e as Error)?.message ?? "").slice(0, 160) }));
        if ((e as Error)?.name === "AbortError" || /aborted/i.test((e as Error)?.message ?? "")) throw e; // out of time: don't retry past the budget
        if (st === 400 && thinking) {
          noThinking.add(model); // this model doesn't take our thinking setting: retry it plain
          continue;
        }
        if (st === 404 || st === 400) break; // next model
        if (st === 429 && !isLast) break; // quotas are per model: try the next one now
        if (st !== undefined && !RETRYABLE.has(st)) throw e;
        if (attempt < 2) await sleep((st === 429 ? 4000 : 800) * 2 ** attempt + Math.random() * 400);
      }
    }
  }
  throw last instanceof Error ? last : new Error("gemini failed");
}

/** Uploads big files through the Files API (inline data is limited to ~20 MB per request). Returns parts + cleanup. */
async function toParts(files: ExtractInput): Promise<{ parts: { text?: string; inlineData?: { mimeType: string; data: string }; fileData?: { fileUri: string; mimeType: string } }[]; cleanup: () => Promise<void> }> {
  const total = files.reduce((n, f) => n + f.data.length, 0);
  const uploaded: string[] = [];
  const parts: { text?: string; inlineData?: { mimeType: string; data: string }; fileData?: { fileUri: string; mimeType: string } }[] = [];
  for (const f of files) {
    parts.push({ text: `--- ${f.kind.toUpperCase()} (${f.name}) ---` });
    if (total <= INLINE_LIMIT_BYTES) {
      parts.push({ inlineData: { mimeType: f.mimeType, data: f.data.toString("base64") } });
      continue;
    }
    const blob = new Blob([new Uint8Array(f.data)], { type: f.mimeType });
    let file = await client().files.upload({ file: blob, config: { mimeType: f.mimeType, abortSignal: AbortSignal.timeout(60_000) } });
    if (file.name) uploaded.push(file.name);
    for (let i = 0; i < 20 && file.state === "PROCESSING" && file.name; i++) {
      await sleep(1000);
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

// ---------- JSON schema helpers (Gemini responseJsonSchema) ----------
const S = { type: "string" };
const nS = { type: ["string", "null"] };
const nI = { type: ["integer", "null"] };
const nB = { type: ["boolean", "null"] };
const nEnum = (values: string[]) => ({ type: ["string", "null"], enum: [...values, null] });
const quote = {
  type: ["object", "null"],
  properties: { doc: { type: "string", enum: ["letter", "policy", "discharge", "bill"] }, page: nI, text: S },
  required: ["doc", "page", "text"],
};

const EXTRACT_SCHEMA = {
  type: "object",
  properties: {
    insurer: nS,
    grievance_contact: { type: "object", properties: { email: nS, phone: nS }, required: ["email", "phone"] },
    policy_number: nS,
    claim_number: nS,
    patient_name: nS,
    policy_first_start_date: { ...nS, description: "YYYY-MM-DD, the first start of continuous cover (not the latest renewal)" },
    continuous_cover_months: nI,
    admission_date: { ...nS, description: "YYYY-MM-DD" },
    discharge_date: { ...nS, description: "YYYY-MM-DD" },
    rejection_letter_date: { ...nS, description: "YYYY-MM-DD" },
    claimed_amount: { ...nI, description: "Integer rupees" },
    approved_amount: { ...nI, description: "Integer rupees, 0 if nothing was paid" },
    decision: nEnum(["full_rejection", "partial_cut"]),
    stated_reasons: {
      type: "array",
      items: {
        type: "object",
        properties: { reason_type: { type: "string", enum: [...REASON_TYPES] }, their_words: S, clause_cited: nS },
        required: ["reason_type", "their_words", "clause_cited"],
      },
    },
    diagnosis_from_hospital: nS,
    cause_from_hospital: nEnum(["accident", "illness", "unknown"]),
    illness_cited: { ...nS, description: "The earlier illness the insurer names, if any, e.g. 'diabetes'" },
    diagnosis_relation: {
      ...nEnum(["related", "unrelated", "unclear"]),
      description: "Is the treated condition medically caused by the illness the insurer cites? null if no illness is cited",
    },
    fraud_alleged: { type: "boolean", description: "True only if the letter explicitly alleges fraud or deliberate concealment with proof" },
    ped_waiting_months_in_policy: nI,
    accidents_exempt_from_initial_waiting: nB,
    cut_applied_to_whole_bill: nB,
    room_rent_limit_per_day: { ...nI, description: "Room-rent limit per day in rupees allowed by the policy schedule (compute 1% of sum insured if stated that way)" },
    room_rent_limit_applied: { ...nI, description: "Room-rent limit per day in rupees that the insurer applied, from the letter" },
    room_rent_limit_quote: quote,
    exclusion_matches_diagnosis: nB,
    letter_reason_text: { ...nS, description: "The exact sentence(s) in the rejection letter that give the reason, quoted" },
    policy_text_chunks: {
      type: "array",
      description: "Up to 25 clauses from the policy document most relevant to this claim (exclusions, waiting periods, room rent, disclosure, moratorium), quoted exactly, with page numbers",
      items: { type: "object", properties: { ref: nS, page: nI, text: S }, required: ["ref", "page", "text"] },
    },
    evidence: {
      type: "object",
      properties: { letter_reason: quote, policy_start: quote, diagnosis: quote },
      required: ["letter_reason", "policy_start", "diagnosis"],
    },
    page_texts: {
      type: "array",
      description: "Only the pages that contain an evidence quote or a policy_text_chunk, transcribed exactly (at most 6 pages; personal numbers may be omitted)",
      items: {
        type: "object",
        properties: { doc: { type: "string", enum: ["letter", "policy", "discharge", "bill"] }, page: { type: "integer" }, text: S },
        required: ["doc", "page", "text"],
      },
    },
    treatment: { ...nS, description: "Short plain name of the treatment, e.g. 'appendicitis surgery'" },
    missing_documents: { type: "array", items: { type: "string", enum: ["letter", "policy", "discharge", "bill"] } },
    readable: { type: "boolean", description: "False if the rejection letter is unreadable or is not an insurance letter" },
  },
  required: [
    "insurer", "grievance_contact", "policy_number", "claim_number", "patient_name", "policy_first_start_date",
    "continuous_cover_months", "admission_date", "discharge_date", "rejection_letter_date", "claimed_amount",
    "approved_amount", "decision", "stated_reasons", "diagnosis_from_hospital", "cause_from_hospital", "illness_cited",
    "diagnosis_relation", "fraud_alleged", "ped_waiting_months_in_policy", "accidents_exempt_from_initial_waiting",
    "cut_applied_to_whole_bill", "room_rent_limit_per_day", "room_rent_limit_applied", "room_rent_limit_quote", "exclusion_matches_diagnosis", "letter_reason_text", "policy_text_chunks", "evidence",
    "page_texts", "treatment", "missing_documents", "readable",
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

const ExtractZ = z.object({
  readable: z.boolean().catch(true),
  page_texts: z.array(z.object({ doc: z.enum(["letter", "policy", "discharge", "bill"]), page: z.number().int(), text: z.string() })).catch([]),
}).passthrough();

export type ExtractInput = { kind: DocKind; mimeType: string; data: Buffer; name: string }[];
export type ExtractResult = { extracted: Extracted; pages: { doc: DocKind; page: number; text: string }[]; readable: boolean };

const isoOrNull = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null);
const intOrNull = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v) : null);

export async function extractDocuments(files: ExtractInput): Promise<ExtractResult> {
  const { parts: fileParts, cleanup } = await toParts(files);
  let res;
  try {
    res = await generate(
      { contents: [{ role: "user", parts: [{ text: EXTRACT_PROMPT }, ...fileParts] }], config: { responseMimeType: "application/json", responseJsonSchema: EXTRACT_SCHEMA, temperature: 0 } },
      150_000,
      "extract",
    );
  } finally {
    await cleanup(); // nothing is left on Google's side either
  }
  const raw = JSON.parse(res.text ?? "{}");
  const base = ExtractZ.parse(raw);
  const r = raw as Record<string, unknown>;
  const ev = (r.evidence ?? {}) as Record<string, unknown>;
  const q = (v: unknown) => {
    const o = v as { doc?: string; page?: number; text?: string } | null;
    return o && typeof o.text === "string" && o.text.trim() ? { doc: (o.doc ?? "letter") as DocKind, page: intOrNull(o.page), text: o.text.trim() } : null;
  };
  const extracted: Extracted = {
    insurer: (r.insurer as string) ?? null,
    grievance_contact: { email: (r.grievance_contact as { email?: string })?.email ?? null, phone: (r.grievance_contact as { phone?: string })?.phone ?? null },
    policy_number: (r.policy_number as string) ?? null,
    claim_number: (r.claim_number as string) ?? null,
    patient_name: (r.patient_name as string) ?? null,
    policy_first_start_date: isoOrNull(r.policy_first_start_date),
    continuous_cover_months: intOrNull(r.continuous_cover_months),
    admission_date: isoOrNull(r.admission_date),
    discharge_date: isoOrNull(r.discharge_date),
    rejection_letter_date: isoOrNull(r.rejection_letter_date),
    claimed_amount: intOrNull(r.claimed_amount),
    approved_amount: intOrNull(r.approved_amount),
    decision: r.decision === "full_rejection" || r.decision === "partial_cut" ? r.decision : null,
    stated_reasons: Array.isArray(r.stated_reasons)
      ? (r.stated_reasons as Extracted["stated_reasons"]).filter((s) => (REASON_TYPES as readonly string[]).includes(s.reason_type))
      : [],
    diagnosis_from_hospital: (r.diagnosis_from_hospital as string) ?? null,
    cause_from_hospital: (r.cause_from_hospital as Extracted["cause_from_hospital"]) ?? null,
    illness_cited: (r.illness_cited as string) ?? null,
    diagnosis_relation: (r.diagnosis_relation as Extracted["diagnosis_relation"]) ?? null,
    fraud_alleged: r.fraud_alleged === true,
    ped_waiting_months_in_policy: intOrNull(r.ped_waiting_months_in_policy),
    accidents_exempt_from_initial_waiting: typeof r.accidents_exempt_from_initial_waiting === "boolean" ? r.accidents_exempt_from_initial_waiting : null,
    cut_applied_to_whole_bill: typeof r.cut_applied_to_whole_bill === "boolean" ? r.cut_applied_to_whole_bill : null,
    room_rent_limit_per_day: intOrNull(r.room_rent_limit_per_day),
    room_rent_limit_applied: intOrNull(r.room_rent_limit_applied),
    room_rent_limit_quote: q(r.room_rent_limit_quote),
    exclusion_matches_diagnosis: typeof r.exclusion_matches_diagnosis === "boolean" ? r.exclusion_matches_diagnosis : null,
    letter_reason_text: (r.letter_reason_text as string) ?? null,
    policy_text_chunks: Array.isArray(r.policy_text_chunks)
      ? (r.policy_text_chunks as Extracted["policy_text_chunks"]).filter((c) => c.text?.trim()).slice(0, 25).map((c) => ({ ref: c.ref ?? null, page: intOrNull(c.page), text: c.text.trim() }))
      : [],
    evidence: { letter_reason: q(ev.letter_reason), policy_start: q(ev.policy_start), diagnosis: q(ev.diagnosis) },
    missing_documents: Array.isArray(r.missing_documents) ? (r.missing_documents as string[]) : [],
    treatment: (r.treatment as string) ?? null,
  };
  return { extracted, pages: base.page_texts, readable: base.readable && Boolean(extracted.letter_reason_text || extracted.stated_reasons.length) };
}

// ---------- Explain and write ----------
const LANG_NAME: Record<Lang, string> = { en: "English", kn: "Kannada (ಕನ್ನಡ)", hi: "Hindi (हिंदी)" };
const LEVEL_NAME: Record<Level, string> = {
  company: "an appeal letter to the insurance company's grievance officer",
  bima_bharosa: "a complaint text for IRDAI's Bima Bharosa portal",
  ombudsman: "a complaint letter to the Insurance Ombudsman",
};

const EXPLAIN_SCHEMA = {
  type: "object",
  properties: {
    sentence: { type: "string", description: "One or two short sentences stating the money and the verdict, matching the given verdict" },
    meaning: { type: "string", description: "Exactly 2 short sentences: what their letter means, in plain words" },
    reasons: {
      type: "array",
      items: { type: "object", properties: { key: S, title: S, body: S }, required: ["key", "title", "body"] },
    },
    terms: {
      type: "array",
      description: "Up to 3 jargon words from their letter, kept in English, with a plain meaning",
      items: { type: "object", properties: { word: S, meaning: S }, required: ["word", "meaning"] },
    },
    letter: { type: "string" },
  },
  required: ["sentence", "meaning", "reasons", "terms", "letter"],
};

const ExplainZ = z.object({
  sentence: z.string().min(3),
  meaning: z.string().min(3),
  reasons: z.array(z.object({ key: z.string(), title: z.string(), body: z.string() })),
  terms: z.array(z.object({ word: z.string(), meaning: z.string() })).max(5),
  letter: z.string().min(40),
});
export type ExplainOut = z.infer<typeof ExplainZ>;

export async function explainAndWrite(input: {
  verdict: Verdict;
  findings: Finding[];
  facts: Record<string, unknown>;
  lang: Lang;
  level: Level;
  letterOnly?: boolean;
}): Promise<ExplainOut> {
  const prompt = `You write for ClaimBack. A rules engine has ALREADY decided this case. You must not change its verdict or add facts.
Verdict (decided by our engine): ${input.verdict}
Findings (decided by our engine), in order: ${JSON.stringify(input.findings.map((f) => ({ key: f.key, strength: f.strength, title: f.title, explanation: f.explanation, quote: f.quote, source_doc: f.source_doc, page: f.page })))}
Facts read from the documents: ${JSON.stringify(input.facts)}

Write in ${LANG_NAME[input.lang]}.
1. "sentence": the verdict line. Name the money at stake. Never promise a win.
2. "meaning": exactly 2 sentences on what the insurer's letter means.
3. "reasons": one item per finding above, same order, same "key", max 3. Restate that finding simply. No new facts.
4. "terms": up to 3 jargon words from their letter, with plain meanings.
5. "letter": ${LEVEL_NAME[input.level]}. Polite and firm. Name the policy number, claim number, clause, dates and amounts from the facts. List each finding as a numbered point. Ask for a reply within 14 days when writing to the company. End with a list of attached documents and "[your phone number]". Use [brackets] for anything missing.
Style: short sentences of at most 15 words. Simple words, about a 6th-grade reading level. Active voice.`;
  const res = await generate({ contents: [{ role: "user", parts: [{ text: prompt }] }], config: { responseMimeType: "application/json", responseJsonSchema: EXPLAIN_SCHEMA, temperature: 0.2 } }, 45_000, "explain");
  const out = ExplainZ.parse(JSON.parse(res.text ?? "{}"));
  // Keep only reasons tied to a real finding.
  const keys = new Set(input.findings.map((f) => f.key));
  out.reasons = out.reasons.filter((r) => keys.has(r.key));
  return out;
}

/** Abort a Gemini call after `ms`, so the result page is never blocked. */
export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
}

// ---------- Ask about your policy (grounded Q&A) ----------
export type AskSource = { id: string; label: string; text: string };
export type AskAnswer = { found: boolean; answer: string; citations: { id: string; label: string; quote: string }[]; verified: boolean };

const ASK_SCHEMA = {
  type: "object",
  properties: {
    found: { type: "boolean", description: "true only if the sources answer the question" },
    answer: { type: "string", description: "2 to 4 short sentences in plain words" },
    citations: {
      type: "array",
      items: { type: "object", properties: { source_id: S, quote: { type: "string", description: "Copied word for word from that source, at most 30 words" } }, required: ["source_id", "quote"] },
    },
  },
  required: ["found", "answer", "citations"],
};
const AskZ = z.object({ found: z.boolean(), answer: z.string().min(1).max(1200), citations: z.array(z.object({ source_id: z.string(), quote: z.string() })).max(4) });

const squash = (s: string) => s.toLowerCase().replace(/[“”"']/g, "").replace(/\s+/g, " ").trim();

/**
 * Answers a family's question using ONLY their own documents. Every quote Gemini cites is checked word for word
 * against the source it names; quotes that don't match are dropped, and an answer with no matching quote is
 * marked unverified so the page says to confirm with the insurer.
 */
export async function askDocuments(input: { question: string; lang: Lang; sources: AskSource[]; verdict: Verdict | null; findings: Finding[] }): Promise<AskAnswer> {
  const prompt = `You answer one question from a family about their Indian health-insurance claim for ClaimBack.
Use ONLY the sources below. They are the family's own documents. Do not use outside knowledge about any insurer.
If the sources don't answer the question, set found=false and say so in one sentence, then suggest asking the insurer in writing.
Never promise a result. Never give legal advice. Do not change or second-guess the assessment below; it was decided by rules.
Assessment by ClaimBack's rules engine: verdict=${input.verdict ?? "unknown"}; findings=${JSON.stringify(input.findings.map((f) => f.title))}

Sources:
${input.sources.map((s) => `[${s.id}] (${s.label})\n${s.text.slice(0, 3000)}`).join("\n\n")}

Question: ${input.question}

Answer in ${LANG_NAME[input.lang]}, 2 to 4 short sentences, simple words. Cite 1 to 3 sources: copy the exact supporting words (in their original language) into "quote".`;
  const res = await generate({ contents: [{ role: "user", parts: [{ text: prompt }] }], config: { responseMimeType: "application/json", responseJsonSchema: ASK_SCHEMA, temperature: 0 } }, 30_000, "ask");
  const out = AskZ.parse(JSON.parse(res.text ?? "{}"));
  const byId = new Map(input.sources.map((s) => [s.id, s]));
  const citations = out.citations
    .map((c) => ({ src: byId.get(c.source_id), quote: c.quote.trim() }))
    .filter((c): c is { src: AskSource; quote: string } => Boolean(c.src && c.quote.length >= 6 && squash(c.src.text).includes(squash(c.quote))))
    .map((c) => ({ id: c.src.id, label: c.src.label, quote: c.quote }));
  return { found: out.found, answer: out.answer.trim(), citations, verified: !out.found || citations.length > 0 };
}
