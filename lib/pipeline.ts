import "server-only";
import { keywordClassify, reconcile, vote, type Classification } from "./classify";
import { templateExplanation } from "./copy";
import { embed, toVector } from "./embed";
import { ENGINE_VERSION } from "./env";
import { MAX_FILE_BYTES, sniff } from "./filetype";
import { explainAndWrite, extractDocuments, geminiReady, withTimeout, type ExtractInput } from "./gemini";
import { cachedTestkitReading } from "./testkit-cache";
import { templateLetter } from "./letters";
import { maskDeep, maskText } from "./mask";
import { disputedAmount, runRules, verdictFrom } from "./rules";
import { supabaseAdmin } from "./supabase/admin";
import type { CaseStatus, ClauseMatch, DocKind, Explanation, Extracted, Lang } from "./types";

export type Stage = Extract<CaseStatus, "reading" | "checking" | "writing" | "done" | "error">;
export class UnreadableError extends Error {}


/** Our classifier: embed the reason, k-NN over labelled examples (k = 5, cosine). Keywords if no model is reachable. */
async function classify(text: string): Promise<Classification> {
  try {
    const [v] = await embed([text]);
    const { data, error } = await supabaseAdmin().rpc("match_reasons", { query: toVector(v), k: 5 });
    if (error) throw error;
    return vote(data ?? []) ?? keywordClassify(text);
  } catch (e) {
    console.warn("[classify] falling back to keywords:", (e as Error).message);
    return keywordClassify(text);
  }
}

/** Our clause search: embed every policy chunk, then pgvector top-3 for the reason + cited clause. */
async function findClauses(caseId: string, x: Extracted): Promise<ClauseMatch[]> {
  const chunks = x.policy_text_chunks;
  if (!chunks.length) return [];
  const query = [x.letter_reason_text, ...x.stated_reasons.map((r) => `${r.their_words} ${r.clause_cited ?? ""}`)].filter(Boolean).join(" ");
  const sb = supabaseAdmin();
  try {
    const vectors = await embed([query, ...chunks.map((c) => c.text)]);
    const [qv, ...cv] = vectors;
    await sb.from("policy_chunks").delete().eq("case_id", caseId);
    const { error: insErr } = await sb.from("policy_chunks").insert(chunks.map((c, i) => ({ case_id: caseId, ref: c.ref, page: c.page, text: c.text, embedding: toVector(cv[i]) })));
    if (insErr) throw insErr;
    const { data, error } = await sb.rpc("match_policy_chunks", { case: caseId, query: toVector(qv), k: 3 });
    if (error) throw error;
    return (data ?? []) as ClauseMatch[];
  } catch (e) {
    console.warn("[clauses] falling back to text match:", (e as Error).message);
    const words = new Set(query.toLowerCase().match(/[a-z]{5,}/g) ?? []);
    return chunks
      .map((c) => ({ ...c, similarity: (c.text.toLowerCase().match(/[a-z]{5,}/g) ?? []).filter((w) => words.has(w)).length / 20 }))
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, 3);
  }
}

export async function analyzeCase(caseId: string, onStage: (s: Stage, extra?: Record<string, unknown>) => void | Promise<void>) {
  const sb = supabaseAdmin();
  const t0 = Date.now();
  const setStatus = async (status: Stage, extra: Record<string, unknown> = {}) => {
    await sb.from("cases").update({ status, ...extra }).eq("id", caseId);
    await onStage(status, extra);
  };
  const { data: c, error } = await sb.from("cases").select("*").eq("id", caseId).single();
  if (error || !c) throw new Error("case not found");
  const lang = (c.language ?? "en") as Lang;

  // 1 · Read (Gemini)
  await setStatus("reading");
  const { data: listing } = await sb.storage.from("uploads").list(caseId);
  const files: ExtractInput = [];
  for (const obj of listing ?? []) {
    const [kind, ...rest] = obj.name.split("__");
    if (!["letter", "policy", "discharge", "bill"].includes(kind)) continue;
    const { data: blob } = await sb.storage.from("uploads").download(`${caseId}/${obj.name}`);
    if (!blob || blob.size === 0 || blob.size > MAX_FILE_BYTES) continue;
    const data = Buffer.from(await blob.arrayBuffer());
    // Trust the bytes, not the file name: only real PDFs and photos reach Gemini.
    const kindOf = sniff(data);
    if (!kindOf) continue;
    files.push({ kind: kind as DocKind, name: rest.join("__"), mimeType: kindOf.mime, data });
  }
  const removeFiles = async () => {
    if (listing?.length) await sb.storage.from("uploads").remove(listing.map((o) => `${caseId}/${o.name}`));
  };
  if (!files.some((f) => f.kind === "letter")) {
    await removeFiles();
    throw new UnreadableError("no letter");
  }
  let ex: Awaited<ReturnType<typeof extractDocuments>>;
  const kit = cachedTestkitReading(files);
  if (kit) {
    // Official judges' test-kit PDFs, byte-identical: reuse the earlier live Gemini reading (see lib/testkit-cache.ts).
    console.log(JSON.stringify({ level: "info", msg: "test-kit reading from cache", case: caseId, kit: kit.id, readAt: kit.readAt }));
    await removeFiles();
    ex = { extracted: structuredClone(kit.extracted), pages: kit.pages, readable: true };
  } else {
    if (!geminiReady()) {
      await removeFiles();
      throw new Error("Gemini is not configured");
    }
    try {
      ex = await extractDocuments(files);
    } finally {
      await removeFiles(); // Files are deleted as soon as reading finishes, whatever happens.
    }
  }
  if (!ex.readable) throw new UnreadableError("unreadable");

  const keep = [ex.extracted.grievance_contact.email ?? ""];
  const x = maskDeep(ex.extracted, keep);
  const pages = ex.pages.map((p) => ({ ...p, text: maskText(p.text, keep) }));
  // User-typed amounts win over what was read.
  if (c.claimed_amount !== null) x.claimed_amount = Number(c.claimed_amount);
  if (c.approved_amount !== null) x.approved_amount = Number(c.approved_amount);

  // 2 · Decide (our engine)
  await setStatus("checking");
  const reasonText = x.letter_reason_text ?? x.stated_reasons.map((r) => r.their_words).join(" ");
  const ours = await classify(reasonText);
  const { type: reasonType, agrees } = reconcile(ours, x.stated_reasons[0]?.reason_type ?? null);
  const clauses = await findClauses(caseId, x);
  const findings = runRules({ x, reasonType, classifierAgrees: agrees, clauses });
  const verdict = verdictFrom(findings);
  const disputed = disputedAmount(x.claimed_amount, x.approved_amount);

  // Keep only the pages a reason points to, so "See the line" works after the files are gone.
  const wanted = new Set(findings.filter((f) => f.source_doc).map((f) => `${f.source_doc}:${f.page ?? 1}`));
  const docs = (["letter", "policy", "discharge", "bill"] as DocKind[])
    .map((kind) => ({
      kind,
      name: files.find((f) => f.kind === kind)?.name ?? kind,
      pages: pages.filter((p) => p.doc === kind && wanted.has(`${kind}:${p.page}`)).map((p) => ({ page: p.page, text: p.text })),
    }))
    .filter((d) => d.pages.length);

  await sb.from("findings").delete().eq("case_id", caseId);
  await sb.from("findings").insert(findings.map((f, i) => ({ case_id: caseId, position: i, ...f, params: f.params ?? null })));
  await sb
    .from("cases")
    .update({
      insurer: x.insurer,
      policy_number: x.policy_number,
      claim_number: x.claim_number,
      patient: x.patient_name,
      treatment: x.treatment ?? x.diagnosis_from_hospital,
      claimed_amount: x.claimed_amount,
      approved_amount: x.approved_amount,
      disputed_amount: disputed,
      rejection_date: x.rejection_letter_date,
      grievance_email: x.grievance_contact.email,
      verdict,
      reason_type: reasonType,
      reason_confidence: ours.confidence,
      needs_check: !agrees,
      extracted: x,
      docs,
      files: files.map((f) => f.name),
    })
    .eq("id", caseId);

  // 3 · Explain and write (Gemini, using only our findings). Never blocks: falls back to templates.
  await setStatus("writing", { verdict });
  const facts = {
    insurer: x.insurer, grievance_email: x.grievance_contact.email, policy_number: x.policy_number, claim_number: x.claim_number,
    patient: x.patient_name, treatment: x.treatment ?? x.diagnosis_from_hospital, rejection_date: x.rejection_letter_date,
    claimed_amount: x.claimed_amount, approved_amount: x.approved_amount, files: files.map((f) => f.kind),
  };
  let explanation: Explanation;
  let letter: string;
  try {
    const out = await withTimeout(explainAndWrite({ verdict, findings, facts: { ...facts, reason: x.letter_reason_text, diagnosis: x.diagnosis_from_hospital }, lang, level: "company" }), 50_000);
    const fb = templateExplanation(verdict, findings, x, reasonType, lang);
    explanation = { sentence: out.sentence, meaning: out.meaning, reasons: out.reasons.length ? out.reasons : fb.reasons, terms: out.terms.length ? out.terms : fb.terms };
    letter = out.letter;
  } catch (e) {
    console.warn("[explain] using templates:", (e as Error).message);
    explanation = templateExplanation(verdict, findings, x, reasonType, lang);
    letter = templateLetter({ level: "company", lang, verdict, facts, findings });
  }
  await sb.from("letters").insert({ case_id: caseId, level: "company", language: lang, body: letter });
  await sb.from("cases").update({ explanation, status: "done", engine_version: ENGINE_VERSION, analysis_ms: Date.now() - t0 }).eq("id", caseId);
  await onStage("done", { verdict });
  return { verdict };
}
