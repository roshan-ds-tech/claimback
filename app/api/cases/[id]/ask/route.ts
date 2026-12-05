import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { err, guard, sameOrigin, withinIpLimit, withinRateLimit } from "@/lib/api";
import { CircuitOpenError } from "@/lib/breaker";
import { embed, toVector } from "@/lib/embed";
import { askDocuments, geminiReady, type AskSource } from "@/lib/gemini";
import { errMessage, logger, requestId } from "@/lib/log";
import { getSample } from "@/lib/samples";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { CaseView, DocKind, Finding } from "@/lib/types";

export const maxDuration = 60;

const Body = z.object({ question: z.string().trim().min(3).max(500), lang: z.enum(["en", "kn", "hi"]) });
const DOC_LABEL: Record<DocKind, string> = { letter: "Rejection letter", policy: "Your policy", discharge: "Discharge summary", bill: "Hospital bill" };

const pageSources = (docs: { kind: DocKind; pages: { page: number; text: string }[] }[]): AskSource[] =>
  docs.flatMap((d) => d.pages.map((p) => ({ id: `${d.kind}-p${p.page}`, label: `${DOC_LABEL[d.kind]}, page ${p.page}`, text: p.text })));

/**
 * "Ask about your policy": a question in English, Kannada or Hindi, answered only from this case's documents,
 * with every quoted line checked against the source. Samples are open to everyone; real cases only to their owner.
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/cases/[id]/ask">) {
  const rid = requestId(req.headers);
  const log = logger(rid, "ask");
  const { id } = await ctx.params;
  if (!geminiReady()) return err(503, "reader_off");
  if (!(await withinIpLimit(req, "ip_ask"))) return err(429, "rate_limited", { rid });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err(400, "invalid");
  const { question, lang } = parsed.data;

  let sources: AskSource[] = [];
  let verdict: CaseView["verdict"] = null;
  let findings: Finding[] = [];
  const sample = getSample(id);
  if (sample) {
    if (!sameOrigin(req)) return err(403, "cross_origin");
    sources = pageSources(sample.docs.map((d) => ({ kind: d.kind, pages: d.pages.map((text, i) => ({ page: i + 1, text })) })));
  } else {
    const g = await guard(req, id);
    if ("res" in g) return g.res;
    if (!(await withinRateLimit(g.user.id, "ask"))) return err(429, "rate_limited", { rid });
    const sb = supabaseAdmin();
    const { data: c } = await sb.from("cases").select("status, verdict, docs, extracted, findings(rule, strength, key, title, explanation, quote, source_doc, page)").eq("id", id).single();
    if (!c || c.status !== "done") return err(409, "not_ready");
    verdict = c.verdict;
    findings = (c.findings ?? []) as Finding[];
    sources = pageSources((c.docs ?? []) as { kind: DocKind; pages: { page: number; text: string }[] }[]);
    const letter = (c.extracted as { letter_reason_text?: string } | null)?.letter_reason_text;
    if (letter) sources.unshift({ id: "letter-reason", label: "Rejection letter", text: letter });
    // The policy clauses closest to the question (pgvector), on top of the pages kept with the case.
    try {
      const [qv] = await embed([question]);
      const { data: near } = await sb.rpc("match_policy_chunks", { case: id, query: toVector(qv), k: 6 });
      for (const [i, ch] of ((near ?? []) as { ref: string | null; page: number | null; text: string }[]).entries())
        sources.push({ id: `clause-${i + 1}`, label: `Your policy${ch.ref ? `, clause ${ch.ref}` : ""}${ch.page ? `, page ${ch.page}` : ""}`, text: ch.text });
    } catch (e) {
      log.warn("clause search failed", { reason: errMessage(e) });
    }
  }
  if (sample) {
    const { sampleView } = await import("@/lib/samples");
    const v = sampleView(sample, "en");
    verdict = v.verdict;
    findings = v.findings;
  }
  if (!sources.length) return err(409, "no_documents");

  try {
    const out = await askDocuments({ question, lang, sources, verdict, findings });
    log.info("answered", { found: out.found, citations: out.citations.length, verified: out.verified });
    return NextResponse.json(out, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    const busy = e instanceof CircuitOpenError || /\b429\b|quota/i.test(errMessage(e));
    log.warn("ask failed", { reason: errMessage(e) });
    return err(busy ? 503 : 502, busy ? "busy" : "failed", { rid });
  }
}
