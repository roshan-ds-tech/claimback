import "server-only";
import { z } from "zod";
import { log } from "@/lib/infra/log";
import { INLINE_LIMIT_BYTES } from "@/lib/infra/filetype";
import { DOC_KINDS, type DocKind, type Extracted } from "@/lib/types";
import { client, generate, sleep } from "./client";
import { EXTRACT_SCHEMA } from "./extract-schema";
import { toExtracted } from "./extract-read";
export { EXTRACT_SCHEMA };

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

/** Keep the provider handle for cleanup even when polling fails. */
async function uploadPart(f: ExtractInput[number], uploaded: string[]): Promise<Part> {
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
  return { fileData: { fileUri: file.uri, mimeType: file.mimeType ?? f.mimeType } };
}

/** Report unresolved removals without including document names or provider error text. */
async function removeUploads(uploaded: string[]) {
  const results = await Promise.allSettled(uploaded.map((name) => client().files.delete({ name })));
  const failed = results.filter((result) => result.status === "rejected").length;
  if (failed) log.warn("Gemini file cleanup incomplete", { failed });
}

/** Uploads big files through the Files API (inline data is limited to ~20 MB per request). Record each remote file as soon as it exists. */
async function toParts(files: ExtractInput, uploaded: string[]): Promise<Part[]> {
  const total = files.reduce((n, f) => n + f.data.length, 0);
  const parts: Part[] = [];
  for (const f of files) {
    parts.push({ text: `--- ${f.kind.toUpperCase()} (${f.name}) ---` });
    if (total <= INLINE_LIMIT_BYTES) {
      parts.push({ inlineData: { mimeType: f.mimeType, data: f.data.toString("base64") } });
      continue;
    }
    parts.push(await uploadPart(f, uploaded));
  }
  return parts;
}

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

/** Read the documents and retain validated facts and evidence pages. */
export async function extractDocuments(files: ExtractInput): Promise<ExtractResult> {
  const uploaded: string[] = [];
  let res;
  try {
    const fileParts = await toParts(files, uploaded);
    res = await generate(
      {
        contents: [{ role: "user", parts: [{ text: EXTRACT_PROMPT }, ...fileParts] }],
        config: { responseMimeType: "application/json", responseJsonSchema: EXTRACT_SCHEMA, temperature: 0 },
      },
      READ_TIMEOUT_MS,
      "extract",
    );
  } finally {
    await removeUploads(uploaded);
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
