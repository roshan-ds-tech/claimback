import { errMessage, log } from "@/lib/infra/log";
import { keywordClassify, reconcile, vote, type Classification } from "../classify";
import { embed, toVector } from "../embed";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { ClauseMatch, Extracted, Finding, ReasonType, Verdict } from "@/lib/types";
import { runRules, verdictFrom } from "../rules";

/** Nearest labelled examples the classifier votes over. */
const CLASSIFIER_K = 5;
/** Policy clauses kept as evidence for the rules. */
const CLAUSES_K = 3;
/** Text-match fallback: shared long words are scaled so ~20 shared words count as a perfect match. */
const TEXT_MATCH_WORDS = 20;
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

export type Decision = {
  reasonType: ReasonType;
  agrees: boolean;
  confidence: number;
  findings: Finding[];
  verdict: Verdict;
};

/** 2 · Decide (our engine, no AI): classify the reason, find the policy clauses, run the rules. */
export async function decide(caseId: string, x: Extracted): Promise<Decision> {
  const reasonText = x.letter_reason_text ?? x.stated_reasons.map((r) => r.their_words).join(" ");
  const ours = await classify(reasonText);
  const { type: reasonType, agrees } = reconcile(ours, x.stated_reasons[0]?.reason_type ?? null);
  const clauses = await findClauses(caseId, x);
  const findings = runRules({ facts: x, reasonType, classifierAgrees: agrees, clauses });
  return { reasonType, agrees, confidence: ours.confidence, findings, verdict: verdictFrom(findings) };
}
