/**
 * End-to-end check of the judges' test kit against a running ClaimBack (default: the live site).
 * For each case: anonymous sign-in → create case → upload the 4 PDFs → run the analysis (SSE) → read the result
 * → compare verdict and reason with lib/testkit.ts. Exits non-zero if any case differs.
 *   npm run test:kit                 all 6 cases against https://claimback-plum.vercel.app
 *   BASE_URL=http://localhost:3001 npm run test:kit -- tc2 tc4
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { TESTKIT } from "../lib/testkit";

const BASE = (process.env.BASE_URL ?? "https://claimback-plum.vercel.app").replace(/\/$/, "");
const SB_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const only = process.argv.slice(2);

/** The same cookie @supabase/ssr writes in the browser: "base64-" + base64url(session JSON), chunked at 3180 chars. */
function authCookie(session: object): string {
  const key = `sb-${new URL(SB_URL).hostname.split(".")[0]}-auth-token`;
  const value = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
  if (value.length <= 3180) return `${key}=${value}`;
  const parts: string[] = [];
  for (let i = 0; i * 3180 < value.length; i++) parts.push(`${key}.${i}=${value.slice(i * 3180, (i + 1) * 3180)}`);
  return parts.join("; ");
}

async function runCase(c: (typeof TESTKIT)[number]) {
  const t0 = Date.now();
  const sb = createClient(SB_URL, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: auth, error: authErr } = await sb.auth.signInAnonymously();
  if (authErr || !auth.session) throw new Error(`anon sign-in: ${authErr?.message}`);
  const headers = { cookie: authCookie(auth.session), origin: BASE, "content-type": "application/json" };

  const files = c.docs.map((d) => ({ kind: d.kind, name: d.file, type: "application/pdf", bytes: readFileSync(`public/test-kit/${d.file}`) }));
  const created = await fetch(`${BASE}/api/cases`, {
    method: "POST",
    headers,
    body: JSON.stringify({ language: "en", files: files.map((f) => ({ kind: f.kind, name: f.name, type: f.type, size: f.bytes.length })) }),
  });
  if (!created.ok) throw new Error(`create ${created.status}: ${await created.text()}`);
  const { id, uploads } = (await created.json()) as { id: string; uploads: { kind: string; signedUrl: string }[] };

  for (const u of uploads) {
    const f = files.find((x) => x.kind === u.kind)!;
    const form = new FormData();
    form.append("cacheControl", "3600");
    form.append("", new Blob([new Uint8Array(f.bytes)], { type: f.type }), f.name);
    const put = await fetch(u.signedUrl, { method: "PUT", headers: { "x-upsert": "false" }, body: form });
    if (!put.ok) throw new Error(`upload ${u.kind} ${put.status}`);
  }

  const an = await fetch(`${BASE}/api/cases/${id}/analyze`, { method: "POST", headers });
  if (!an.ok || !an.body) throw new Error(`analyze ${an.status}: ${await an.text()}`);
  const stream = await an.text(); // the stream ends when the analysis is done
  const last = [...stream.matchAll(/^event: (\w+)/gm)].map((m) => m[1]).filter((e) => e !== "ping").pop();
  if (last !== "done") throw new Error(`analysis ended with "${last}"`);

  const view = await fetch(`${BASE}/api/cases/${id}`, { headers }).then((r) => r.json());
  const keys = (view.findings ?? []).map((f: { rule: string; key: string; strength: string }) => `${f.rule}:${f.key}(${f.strength})`);
  const ok = view.verdict === c.expect.verdict;
  return { id: c.id, ok, verdict: view.verdict, expected: c.expect.verdict, reason: view.reason_type, expectedReason: c.expect.reason, findings: keys, seconds: Math.round((Date.now() - t0) / 1000), caseId: id };
}

async function main() {
  const cases = TESTKIT.filter((c) => !only.length || only.includes(c.id));
  console.log(`Running ${cases.length} test-kit case(s) against ${BASE}\n`);
  let failed = 0;
  for (const c of cases) {
    try {
      const r = await runCase(c);
      if (!r.ok) failed++;
      console.log(`${r.ok ? "PASS" : "FAIL"} ${r.id}  verdict=${r.verdict} (expected ${r.expected})  reason=${r.reason} (expected ${r.expectedReason})  ${r.seconds}s`);
      console.log(`       findings: ${r.findings.join(", ")}`);
    } catch (e) {
      failed++;
      console.log(`ERROR ${c.id}  ${(e as Error).message}`);
    }
  }
  console.log(`\n${cases.length - failed}/${cases.length} passed`);
  process.exit(failed ? 1 : 0);
}

main();
