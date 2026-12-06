import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { embed, toVector } from "@/lib/engine/embed";
import { getSample, sampleView, type Sample } from "@/lib/fixtures/samples";
import { askDocuments, geminiReady, isGeminiBusy, type AskSource } from "@/lib/gemini";
import { authorize, err, limited, readJson, sameOrigin } from "@/lib/infra/api";
import { errMessage, logger, requestId } from "@/lib/infra/log";
import { LangZ } from "@/lib/schemas";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { CaseView, DocKind, Finding } from "@/lib/types";
import { DOC_LABEL } from "@/lib/content/labels";

export const maxDuration = 60;

/** Policy clauses fetched by similarity to the question, on top of the pages kept with the case. */
const NEAREST_CLAUSES = 6;
const Body = z.object({ question: z.string().trim().min(3).max(500), lang: LangZ });

type ClauseRow = { ref: string | null; page: number | null; text: string };
type Pages = { kind: DocKind; pages: { page: number; text: string }[] };
type Grounding = { sources: AskSource[]; verdict: CaseView["verdict"]; findings: Finding[] };
type Log = ReturnType<typeof logger>;

const pageSources = (docs: Pages[]): AskSource[] =>
  docs.flatMap((d) =>
    d.pages.map((p) => ({ id: `${d.kind}-p${p.page}`, label: `${DOC_LABEL[d.kind]}, page ${p.page}`, text: p.text })),
  );

/** A sample case: its printed pages and the engine's findings. */
function sampleGrounding(sample: Sample): Grounding {
  const v = sampleView(sample, "en");
  const docs = sample.docs.map((d) => ({ kind: d.kind, pages: d.pages.map((text, i) => ({ page: i + 1, text })) }));
  return { sources: pageSources(docs), verdict: v.verdict, findings: v.findings };
}

/** A real case: the rejection reason, the kept pages, and the policy clauses nearest the question (pgvector). */
async function caseGrounding(id: string, question: string, log: Log): Promise<Grounding | null> {
  const sb = supabaseAdmin();
  const { data: c } = await sb
    .from("cases")
    .select(
      "status, verdict, docs, extracted, findings(rule, strength, key, title, explanation, quote, source_doc, page)",
    )
    .eq("id", id)
    // docs, extracted and findings are JSON columns: their shapes are the app's own types.
    .single<{
      status: string;
      verdict: CaseView["verdict"];
      docs: Pages[] | null;
      extracted: { letter_reason_text?: string } | null;
      findings: Finding[] | null;
    }>();
  if (!c || c.status !== "done") return null;
  const sources = pageSources(c.docs ?? []);
  const reason = c.extracted?.letter_reason_text;
  if (reason) sources.unshift({ id: "letter-reason", label: "Rejection letter", text: reason });
  try {
    const [qv] = await embed([question]);
    const { data } = await sb.rpc("match_policy_chunks", { case: id, query: toVector(qv), k: NEAREST_CLAUSES });
    const near: ClauseRow[] | null = data;
    (near ?? []).forEach((ch, i) =>
      sources.push({
        id: `clause-${i + 1}`,
        label: `Your policy${ch.ref ? `, clause ${ch.ref}` : ""}${ch.page ? `, page ${ch.page}` : ""}`,
        text: ch.text,
      }),
    );
  } catch (e) {
    log.warn("clause search failed", { reason: errMessage(e) });
  }
  return { sources, verdict: c.verdict, findings: c.findings ?? [] };
}

/**
 * "Ask about your policy": a question in English, Kannada or Hindi, answered only from this case's documents,
 * with every quoted line checked against the source. Samples are open to everyone; real cases only to their owner.
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/cases/[id]/ask">) {
  const rid = requestId(req.headers);
  const log = logger(rid, "ask");
  const { id } = await ctx.params;
  if (!geminiReady()) return err(503, "reader_off");
  const overIp = await limited(req, { ip: "ip_ask", rid });
  if (overIp) return overIp.res;
  const body = await readJson(req, Body);
  if ("res" in body) return body.res;
  const { question, lang } = body.data;

  const sample = getSample(id);
  let grounding: Grounding | null;
  if (sample) {
    if (!sameOrigin(req)) return err(403, "cross_origin");
    grounding = sampleGrounding(sample);
  } else {
    const auth = await authorize(req, { caseId: id, user: "ask", rid });
    if ("res" in auth) return auth.res;
    grounding = await caseGrounding(id, question, log);
    if (!grounding) return err(409, "not_ready");
  }
  if (!grounding.sources.length) return err(409, "no_documents");

  try {
    const out = await askDocuments({ question, lang, ...grounding });
    log.info("answered", { found: out.found, citations: out.citations.length, verified: out.verified });
    return NextResponse.json(out, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    const busy = isGeminiBusy(e);
    log.warn("ask failed", { reason: errMessage(e) });
    return err(busy ? 503 : 502, busy ? "busy" : "failed", { rid });
  }
}
