/**
 * Builds the 3 demo cases (made-up insurer and people):
 *  1. sample PDFs in public/samples/ so judges can download and upload them;
 *  2. pre-computed results saved as is_sample = true cases, so "Try a sample case" needs no AI call.
 * Verdicts come from our rules engine (lib/fixtures/samples.ts → sampleView).
 * Run: npm run make:samples   (step 2 is skipped if Supabase env is missing)
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { mkdirSync, writeFileSync } from "node:fs";
import { docPdf } from "./pdf-doc";
import { SAMPLES, sampleView } from "@/lib/fixtures/samples";

async function main() {
  mkdirSync("public/samples", { recursive: true });
  for (const s of SAMPLES)
    for (const d of s.docs) {
      writeFileSync(`public/samples/${d.file}`, await docPdf(d.title, d.pages));
      console.log("wrote", `public/samples/${d.file}`);
    }

  if (!process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.NEXT_PUBLIC_SUPABASE_URL) {
    console.log(
      "Supabase env missing: skipped saving sample cases (the app serves them from lib/fixtures/samples.ts anyway).",
    );
    return;
  }
  const { supabaseAdmin } = await import("../lib/supabase/admin");
  const sb = supabaseAdmin();
  for (const s of SAMPLES) {
    const v = sampleView(s, "en");
    await sb.from("cases").delete().eq("slug", s.slug);
    const { data: c, error } = await sb
      .from("cases")
      .insert({
        slug: s.slug,
        is_sample: true,
        owner: null,
        status: "done",
        language: "en",
        verdict: v.verdict,
        insurer: v.insurer,
        policy_number: v.policy_number,
        claim_number: v.claim_number,
        patient: v.patient,
        treatment: v.treatment,
        claimed_amount: v.claimed_amount,
        approved_amount: v.approved_amount,
        disputed_amount: v.disputed_amount,
        rejection_date: v.rejection_date,
        grievance_email: v.grievance_email,
        reason_type: v.reason_type,
        reason_confidence: v.reason_confidence,
        extracted: s.x,
        explanation: v.explanation,
        docs: v.docs,
        files: v.files,
      })
      .select("id")
      .single();
    if (error || !c) throw error;
    await sb
      .from("findings")
      .insert(v.findings.map((f, i) => ({ case_id: c.id, position: i, ...f, params: f.params ?? null })));
    await sb.from("letters").insert({ case_id: c.id, level: "company", language: "en", body: v.letter?.body ?? "" });
    console.log(`saved sample "${s.slug}" → verdict ${v.verdict}`);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
