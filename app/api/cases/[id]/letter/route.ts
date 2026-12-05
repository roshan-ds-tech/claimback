import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";

export const maxDuration = 60;
import { err, guard, withinRateLimit } from "@/lib/api";
import { CASE_SELECT, rowToView } from "@/lib/caseview";
import { explainAndWrite, geminiReady, withTimeout } from "@/lib/gemini";
import { templateLetter } from "@/lib/letters";
import { supabaseAdmin } from "@/lib/supabase/admin";

const Body = z.object({ level: z.enum(["company", "bima_bharosa", "ombudsman"]), language: z.enum(["en", "kn", "hi"]) });

/** Makes a letter for { level, language }. Gemini writes it from our findings; templates if Gemini fails. */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/cases/[id]/letter">) {
  const { id } = await ctx.params;
  const g = await guard(req, id);
  if ("res" in g) return g.res;
  if (!(await withinRateLimit(g.user.id, "letter"))) return err(429, "rate_limited");
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err(400, "invalid");
  const { level, language } = parsed.data;

  const sb = supabaseAdmin();
  const { data } = await sb.from("cases").select(CASE_SELECT).eq("id", id).single();
  if (!data) return err(404, "not_found");
  const v = rowToView(data);
  const verdict = v.verdict ?? "worth";
  const sentOn = v.events.find((e) => e.type === "sent_to_company")?.happened_on ?? null;
  const facts = {
    insurer: v.insurer, grievance_email: v.grievance_email, policy_number: v.policy_number, claim_number: v.claim_number, patient: v.patient,
    treatment: v.treatment, rejection_date: v.rejection_date, claimed_amount: v.claimed_amount, approved_amount: v.approved_amount, sent_on: sentOn,
    files: v.docs.map((x) => x.kind),
  };
  let body: string;
  try {
    if (!geminiReady()) throw new Error("no gemini");
    body = (await withTimeout(explainAndWrite({ verdict, findings: v.findings, facts, lang: language, level }), 50_000)).letter;
  } catch {
    body = templateLetter({ level, lang: language, verdict, facts, findings: v.findings });
  }
  await sb.from("letters").insert({ case_id: id, level, language, body });
  return NextResponse.json({ body, level, language });
}
