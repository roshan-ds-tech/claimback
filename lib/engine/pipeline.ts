import "server-only";
import { must } from "@/lib/infra/db";
import { errMessage, log } from "@/lib/infra/log";
import { keywordClassify, reconcile, vote, type Classification } from "./classify";
import { templateExplanation } from "@/lib/content/copy";
import { embed, toVector } from "./embed";
import { ENGINE_VERSION } from "@/lib/infra/env";
import { MAX_FILE_BYTES, sniff } from "@/lib/infra/filetype";
import {
  explainAndWrite,
  extractDocuments,
  geminiReady,
  withTimeout,
  type ExtractInput,
  type ExtractResult,
} from "@/lib/gemini";
import { cachedTestkitReading } from "./testkit-cache";
import { letterFactsFromExtracted, templateLetter } from "@/lib/appeal/letters";
import { maskDeep, maskText } from "@/lib/infra/mask";
import { disputedAmount, runRules, verdictFrom } from "./rules";
import { supabaseAdmin } from "@/lib/supabase/admin";
import {
  DOC_KINDS,
  isDocKind,
  type CaseStatus,
  type ClauseMatch,
  type Explanation,
  type Extracted,
  type Finding,
  type Lang,
  type ReasonType,
  type Verdict,
} from "@/lib/types";
import { isLang } from "@/lib/i18n/dict";

export type AnalysisStage = Extract<CaseStatus, "reading" | "checking" | "writing" | "done" | "error">;
/** The upload has no readable rejection letter: the family is asked for a clearer photo. */
export class UnreadableError extends Error {}

/** Nearest labelled examples the classifier votes over. */
const CLASSIFIER_K = 5;
/** Policy clauses kept as evidence for the rules. */
const CLAUSES_K = 3;
/** Text-match fallback: shared long words are scaled so ~20 shared words count as a perfect match. */
const TEXT_MATCH_WORDS = 20;
/** Gemini may take this long to explain and write before templates are used. */
const EXPLAIN_TIMEOUT_MS = 50_000;

/** Our classifier: embed the reason, k-NN over labelled examples (k = 5, cosine). Keywords if no model is reachable. */
async function classify(text: string): Promise<Classification> {
  try {
    const [v] = await embed([text]);
    const { data, error } = await supabaseAdmin().rpc("match_reasons", { query: toVector(v), k: CLASSIFIER_K });
    if (error) throw error;
    return vote(data ?? []) ?? keywordClassify(text);
  } catch (e) {
    log.warn("classifier unavailable, using keywords", { reason: errMessage(e) });
    return keywordClassify(text);
  }
}

/** Our clause search: embed every policy chunk, then pgvector top-3 for the reason + cited clause. */
async function findClauses(caseId: string, x: Extracted): Promise<ClauseMatch[]> {
  const chunks = x.policy_text_chunks;
  if (!chunks.length) return [];
  const query = [x.letter_reason_text, ...x.stated_reasons.map((r) => `${r.their_words} ${r.clause_cited ?? ""}`)]
    .filter(Boolean)
    .join(" ");
  const sb = supabaseAdmin();
  try {
    const vectors = await embed([query, ...chunks.map((c) => c.text)]);
    const [qv, ...cv] = vectors;
    await sb.from("policy_chunks").delete().eq("case_id", caseId);
    const { error: insErr } = await sb
      .from("policy_chunks")
      .insert(
        chunks.map((c, i) => ({ case_id: caseId, ref: c.ref, page: c.page, text: c.text, embedding: toVector(cv[i]) })),
      );
    if (insErr) throw insErr;
    const { data, error } = await sb.rpc("match_policy_chunks", { case: caseId, query: toVector(qv), k: CLAUSES_K });
    if (error) throw error;
    return (data ?? []) satisfies ClauseMatch[];
  } catch (e) {
    log.warn("clause search unavailable, using text match", { reason: errMessage(e) });
    const words = new Set(query.toLowerCase().match(/[a-z]{5,}/g) ?? []);
    return chunks
      .map((c) => ({
        ...c,
        similarity:
          (c.text.toLowerCase().match(/[a-z]{5,}/g) ?? []).filter((w) => words.has(w)).length / TEXT_MATCH_WORDS,
      }))
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, CLAUSES_K);
  }
}

type Supabase = ReturnType<typeof supabaseAdmin>;
type Upload = ExtractInput[number];

/** The case's uploads, typed by their bytes (not their names), and a way to delete them all. */
async function loadUploads(sb: Supabase, caseId: string): Promise<{ files: Upload[]; removeAll: () => Promise<void> }> {
  const { data: listing } = await sb.storage.from("uploads").list(caseId);
  const read = async (objName: string): Promise<Upload | null> => {
    const [kind, ...rest] = objName.split("__");
    if (!isDocKind(kind)) return null;
    const { data: blob } = await sb.storage.from("uploads").download(`${caseId}/${objName}`);
    if (!blob || blob.size === 0 || blob.size > MAX_FILE_BYTES) return null;
    const data = Buffer.from(await blob.arrayBuffer());
    // Trust the bytes, not the file name: only real PDFs and photos reach Gemini.
    const type = sniff(data);
    return type ? { kind, name: rest.join("__"), mimeType: type.mime, data } : null;
  };
  // Downloaded in parallel; the order of the listing is kept.
  const files = (await Promise.all((listing ?? []).map((obj) => read(obj.name)))).filter((f) => f !== null);
  const removeAll = async () => {
    if (listing?.length) await sb.storage.from("uploads").remove(listing.map((o) => `${caseId}/${o.name}`));
  };
  return { files, removeAll };
}

/**
 * 1 · Read. Gemini reads the documents, or, for byte-identical judges' test-kit PDFs, the earlier live reading is
 * reused (lib/engine/testkit-cache.ts). The uploads are deleted as soon as reading ends, whatever happens.
 */
async function readDocuments(caseId: string, files: Upload[], removeAll: () => Promise<void>): Promise<ExtractResult> {
  try {
    if (!files.some((f) => f.kind === "letter")) throw new UnreadableError("no letter");
    const kit = cachedTestkitReading(files);
    if (kit) {
      log.info("test-kit reading from cache", { case: caseId, kit: kit.id, readAt: kit.readAt });
      return { extracted: structuredClone(kit.extracted), pages: kit.pages, readable: true };
    }
    if (!geminiReady()) throw new Error("Gemini is not configured");
    return await extractDocuments(files);
  } finally {
    await removeAll();
  }
}

/** Personal numbers masked (the insurer's grievance email is kept); amounts the family typed win over what was read. */
function prepareFacts(ex: ExtractResult, typed: { claimed_amount: number | null; approved_amount: number | null }) {
  const keep = [ex.extracted.grievance_contact.email ?? ""];
  const x = maskDeep(ex.extracted, keep);
  const pages = ex.pages.map((p) => ({ ...p, text: maskText(p.text, keep) }));
  if (typed.claimed_amount !== null) x.claimed_amount = Number(typed.claimed_amount);
  if (typed.approved_amount !== null) x.approved_amount = Number(typed.approved_amount);
  return { x, pages };
}

type Decision = { reasonType: ReasonType; agrees: boolean; confidence: number; findings: Finding[]; verdict: Verdict };

/** 2 · Decide (our engine, no AI): classify the reason, find the policy clauses, run the rules. */
async function decide(caseId: string, x: Extracted): Promise<Decision> {
  const reasonText = x.letter_reason_text ?? x.stated_reasons.map((r) => r.their_words).join(" ");
  const ours = await classify(reasonText);
  const { type: reasonType, agrees } = reconcile(ours, x.stated_reasons[0]?.reason_type ?? null);
  const clauses = await findClauses(caseId, x);
  const findings = runRules({ facts: x, reasonType, classifierAgrees: agrees, clauses });
  return { reasonType, agrees, confidence: ours.confidence, findings, verdict: verdictFrom(findings) };
}

/** Only the pages a finding points to are kept, so "See the line" works after the files are gone. */
function keptPages(findings: Finding[], pages: ExtractResult["pages"], files: Upload[]) {
  const wanted = new Set(findings.filter((f) => f.source_doc).map((f) => `${f.source_doc}:${f.page ?? 1}`));
  return DOC_KINDS.map((kind) => ({
    kind,
    name: files.find((f) => f.kind === kind)?.name ?? kind,
    pages: pages
      .filter((p) => p.doc === kind && wanted.has(`${kind}:${p.page}`))
      .map((p) => ({ page: p.page, text: p.text })),
  })).filter((d) => d.pages.length);
}

async function saveDecision(
  sb: Supabase,
  caseId: string,
  x: Extracted,
  d: Decision,
  docs: ReturnType<typeof keptPages>,
  files: Upload[],
) {
  must(await sb.from("findings").delete().eq("case_id", caseId), "clear findings");
  const rows = d.findings.map((f, i) => ({ case_id: caseId, position: i, ...f, params: f.params ?? null }));
  must(await sb.from("findings").insert(rows), "save findings");
  const saved = await sb
    .from("cases")
    .update({
      insurer: x.insurer,
      policy_number: x.policy_number,
      claim_number: x.claim_number,
      patient: x.patient_name,
      treatment: x.treatment ?? x.diagnosis_from_hospital,
      claimed_amount: x.claimed_amount,
      approved_amount: x.approved_amount,
      disputed_amount: disputedAmount(x.claimed_amount, x.approved_amount),
      rejection_date: x.rejection_letter_date,
      grievance_email: x.grievance_contact.email,
      verdict: d.verdict,
      reason_type: d.reasonType,
      reason_confidence: d.confidence,
      needs_check: !d.agrees,
      extracted: x,
      docs,
      files: files.map((f) => f.name),
    })
    .eq("id", caseId);
  must(saved, "save decision");
}

/** 3 · Explain and write: Gemini, given only our findings. Never blocks: falls back to templates. */
async function explain(
  x: Extracted,
  d: Decision,
  lang: Lang,
  files: Upload[],
): Promise<{ explanation: Explanation; letter: string }> {
  const facts = letterFactsFromExtracted(
    x,
    files.map((f) => f.kind),
  );
  const { verdict, findings, reasonType } = d;
  try {
    const out = await withTimeout(
      explainAndWrite({
        verdict,
        findings,
        facts: { ...facts, reason: x.letter_reason_text, diagnosis: x.diagnosis_from_hospital },
        lang,
        level: "company",
      }),
      EXPLAIN_TIMEOUT_MS,
    );
    const fallback = templateExplanation(verdict, findings, x, reasonType, lang);
    return {
      explanation: {
        sentence: out.sentence,
        meaning: out.meaning,
        reasons: out.reasons.length ? out.reasons : fallback.reasons,
        terms: out.terms.length ? out.terms : fallback.terms,
      },
      letter: out.letter,
    };
  } catch (e) {
    log.warn("explanation from templates", { reason: errMessage(e) });
    return {
      explanation: templateExplanation(verdict, findings, x, reasonType, lang),
      letter: templateLetter({ level: "company", lang, verdict, facts, findings }),
    };
  }
}

/** Runs one case end to end: read → decide → explain, reporting each stage as it starts. */
export async function analyzeCase(
  caseId: string,
  onStage: (s: AnalysisStage, extra?: Record<string, unknown>) => void | Promise<void>,
) {
  const sb = supabaseAdmin();
  const t0 = Date.now();
  const setStatus = async (status: AnalysisStage, extra: Record<string, unknown> = {}) => {
    must(
      await sb
        .from("cases")
        .update({ status, ...extra })
        .eq("id", caseId),
      "save status",
    );
    await onStage(status, extra);
  };
  const { data: c, error } = await sb.from("cases").select("*").eq("id", caseId).single();
  if (error || !c) throw new Error("case not found");
  const lang: Lang = isLang(c.language) ? c.language : "en";

  await setStatus("reading");
  const { files, removeAll } = await loadUploads(sb, caseId);
  const ex = await readDocuments(caseId, files, removeAll);
  if (!ex.readable) throw new UnreadableError("unreadable");
  const { x, pages } = prepareFacts(ex, c);

  await setStatus("checking");
  const decision = await decide(caseId, x);
  await saveDecision(sb, caseId, x, decision, keptPages(decision.findings, pages, files), files);

  await setStatus("writing", { verdict: decision.verdict });
  const { explanation, letter } = await explain(x, decision, lang, files);
  must(
    await sb.from("letters").insert({ case_id: caseId, level: "company", language: lang, body: letter }),
    "save letter",
  );
  const result = { explanation, status: "done", engine_version: ENGINE_VERSION, analysis_ms: Date.now() - t0 };
  must(await sb.from("cases").update(result).eq("id", caseId), "save result");
  await onStage("done", { verdict: decision.verdict });
  return { verdict: decision.verdict };
}
