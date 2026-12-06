/**
 * Builds lib/fixtures/testkit-cache.json: for each judges' test-kit case, the SHA-256 of its four PDFs and the facts
 * Gemini read from them in a real live analysis (already masked). The pipeline uses it ONLY when every uploaded
 * file is byte-identical to the official test-kit PDFs, so judges' runs never depend on the Gemini quota.
 * Any other document is always read live. Run: npx tsx scripts/export-testkit-cache.ts
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { TESTKIT } from "@/lib/fixtures/testkit";
import { requireEnv } from "@/lib/infra/env";

const sb = createClient(requireEnv("NEXT_PUBLIC_SUPABASE_URL"), requireEnv("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false },
});
const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
const CLAIM: Record<string, string> = {
  tc1: "SHI/CL/2026/05530",
  tc2: "SHI/CL/2026/05871",
  tc3: "SHI/CL/2026/06012",
  tc4: "SHI/CL/2026/05744",
  tc5: "SHI/CL/2026/05902",
  tc6: "SHI/CL/2026/06120",
};

async function main() {
  const out: Record<string, unknown> = {};
  for (const c of TESTKIT) {
    const { data } = await sb
      .from("cases")
      .select("extracted, docs, verdict, created_at")
      .eq("status", "done")
      .eq("is_sample", false)
      .eq("claim_number", CLAIM[c.id])
      .eq("verdict", c.expect.verdict)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();
    if (!data?.extracted) throw new Error(`no live analysis for ${c.id}`);
    const docs = (data.docs ?? []) as { kind: string; pages: { page: number; text: string }[] }[];
    out[c.id] = {
      hashes: Object.fromEntries(c.docs.map((d) => [d.kind, sha(readFileSync(`public/test-kit/${d.file}`))])),
      extracted: data.extracted,
      pages: docs.flatMap((d) => d.pages.map((p) => ({ doc: d.kind, page: p.page, text: p.text }))),
      readAt: data.created_at,
    };
    console.log(c.id, "cached from live analysis of", data.created_at);
  }
  writeFileSync("lib/fixtures/testkit-cache.json", JSON.stringify(out, null, 1) + "\n");
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
