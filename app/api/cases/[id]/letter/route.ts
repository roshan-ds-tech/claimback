import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { letterFactsFrom, templateLetter } from "@/lib/appeal/letters";
import { explainAndWrite, geminiReady, withTimeout } from "@/lib/gemini";
import { authorize, err, readJson } from "@/lib/infra/api";
import { log } from "@/lib/infra/log";
import { LangZ, LevelZ } from "@/lib/schemas";
import { verdictOrDefault } from "@/lib/types";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { CASE_SELECT, rowToView } from "@/lib/view/case-view";

export const maxDuration = 60;

/** How long Gemini may take to write a letter before the template is used instead. */
const WRITE_TIMEOUT_MS = 50_000;
const Body = z.object({ level: LevelZ, language: LangZ });

/** Makes a letter for { level, language }. Gemini writes it from our findings; templates if Gemini fails. */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/cases/[id]/letter">) {
  const { id } = await ctx.params;
  const auth = await authorize(req, { caseId: id, user: "letter" });
  if ("res" in auth) return auth.res;
  const body = await readJson(req, Body);
  if ("res" in body) return body.res;
  const { level, language } = body.data;

  const sb = supabaseAdmin();
  const { data } = await sb.from("cases").select(CASE_SELECT).eq("id", id).single();
  if (!data) return err(404, "not_found");
  const v = rowToView(data);
  const verdict = verdictOrDefault(v.verdict);
  const facts = letterFactsFrom(v);
  let letter: string;
  try {
    if (!geminiReady()) throw new Error("Gemini is not configured");
    const written = await withTimeout(
      (signal) => explainAndWrite({ signal, verdict, findings: v.findings, facts, lang: language, level }),
      WRITE_TIMEOUT_MS,
    );
    letter = written.letter;
  } catch {
    log.warn("letter from template", { case: id });
    letter = templateLetter({ level, lang: language, verdict, facts, findings: v.findings });
  }
  const saved = await sb.from("letters").insert({ case_id: id, level, language, body: letter });
  if (saved.error) log.warn("letter not saved", { case: id, reason: saved.error.message }); // the family still gets it
  return NextResponse.json({ body: letter, level, language });
}
