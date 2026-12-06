/**
 * End-to-end check of the judges' test kit against a running ClaimBack (default: the live site).
 * For each case: anonymous sign-in → create case → upload the 4 PDFs → run the analysis (SSE) → read the result
 * → compare verdict, reason and expected rules with lib/fixtures/testkit.ts. Exits non-zero if any case differs.
 *   npm run test:kit                 all 6 cases against https://claimback-plum.vercel.app
 *   BASE_URL=http://localhost:3001 npm run test:kit -- tc2 tc4
 *   KIT_EMAIL=you@gmail.com npm run test:kit -- tc2   (the demo complaints' copies are emailed to you)
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { readFileSync } from "node:fs";
import { TESTKIT } from "@/lib/fixtures/testkit";
import { anonymousSession, authCookie, BASE } from "./lib/session";

const only = process.argv.slice(2);

type KitFile = { kind: string; name: string; type: string; bytes: Buffer };
type Headers = { cookie: string; origin: string; "content-type": string };

/** A fresh anonymous visitor's request headers. */
async function signIn(): Promise<Headers> {
  return { cookie: authCookie(await anonymousSession()), origin: BASE, "content-type": "application/json" };
}

/** Creates the case and uploads each PDF to its signed URL, as the checker does. */
async function createAndUpload(headers: Headers, files: KitFile[]): Promise<string> {
  const created = await fetch(`${BASE}/api/cases`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      language: "en",
      files: files.map((f) => ({ kind: f.kind, name: f.name, type: f.type, size: f.bytes.length })),
    }),
  });
  if (!created.ok) throw new Error(`create ${created.status}: ${await created.text()}`);
  const { id, uploads } = (await created.json()) as { id: string; uploads: { kind: string; signedUrl: string }[] };
  for (const u of uploads) {
    const f = files.find((x) => x.kind === u.kind);
    if (!f) throw new Error(`no file for ${u.kind}`);
    const form = new FormData();
    form.append("cacheControl", "3600");
    form.append("", new Blob([new Uint8Array(f.bytes)], { type: f.type }), f.name);
    const put = await fetch(u.signedUrl, { method: "PUT", headers: { "x-upsert": "false" }, body: form });
    if (!put.ok) throw new Error(`upload ${u.kind} ${put.status}`);
  }
  return id;
}

/** Runs the analysis to the end of its event stream; it must finish with "done". */
async function analyse(headers: Headers, id: string) {
  const an = await fetch(`${BASE}/api/cases/${id}/analyze`, { method: "POST", headers });
  if (!an.ok || !an.body) throw new Error(`analyze ${an.status}: ${await an.text()}`);
  const stream = await an.text(); // the stream ends when the analysis is done
  const last = [...stream.matchAll(/^event: (\w+)/gm)]
    .map((m) => m[1])
    .filter((e) => e !== "ping")
    .pop();
  if (last !== "done") throw new Error(`analysis ended with "${last}"`);
}

/** Files complaints from the portal at two levels. The demo insurer must never be really emailed. */
async function fileComplaints(headers: Headers, id: string, letter: string, paper: KitFile): Promise<string[]> {
  const filed: string[] = [];
  for (const level of ["company", "bima_bharosa"] as const) {
    const form = new FormData();
    const payload = {
      level,
      name: "Test Judge",
      email: process.env.KIT_EMAIL ?? "judge@example.com",
      body: letter,
      attachLetterPdf: true,
      consent: true,
    };
    form.set("payload", JSON.stringify(payload));
    form.append("files", new Blob([new Uint8Array(paper.bytes)], { type: "application/pdf" }), paper.name);
    const res = await fetch(`${BASE}/api/cases/${id}/complaint`, {
      method: "POST",
      headers: { cookie: headers.cookie, origin: BASE },
      body: form,
    });
    const j = await res.json().catch(() => ({}));
    filed.push(`${level}:${res.status}/${j.status ?? j.error}`);
    if (!res.ok || j.status !== "demo") throw new Error(`complaint ${level} → ${res.status} ${JSON.stringify(j)}`);
  }
  const view = await fetch(`${BASE}/api/cases/${id}`, { headers }).then((r) => r.json());
  const events: string[] = (view.events ?? []).map((e: { type: string }) => e.type);
  if (!events.includes("sent_to_company") || !events.includes("sent_to_irdai"))
    throw new Error(`tracker not updated: ${events}`);
  return filed;
}

async function runCase(c: (typeof TESTKIT)[number]) {
  const t0 = Date.now();
  const headers = await signIn();
  const files: KitFile[] = c.docs.map((d) => ({
    kind: d.kind,
    name: d.file,
    type: "application/pdf",
    bytes: readFileSync(`public/test-kit/${d.file}`),
  }));
  const id = await createAndUpload(headers, files);
  await analyse(headers, id);
  const view = await fetch(`${BASE}/api/cases/${id}`, { headers }).then((r) => r.json());
  const findings: { rule: string; key: string; strength: string }[] = view.findings ?? [];
  const keys = findings.map((f) => `${f.rule}:${f.key}(${f.strength})`);
  const filed = await fileComplaints(headers, id, view.letter?.body ?? "", files[0]);

  const observedRules = new Set(findings.map((f) => f.rule));
  const missingRules = c.expect.rules.filter((rule) => !observedRules.has(rule));
  const ok = view.verdict === c.expect.verdict && view.reason_type === c.expect.reason && missingRules.length === 0;
  return {
    filed,
    id: c.id,
    ok,
    verdict: view.verdict,
    expected: c.expect.verdict,
    reason: view.reason_type,
    expectedReason: c.expect.reason,
    findings: keys,
    missingRules,
    seconds: Math.round((Date.now() - t0) / 1000),
    caseId: id,
  };
}

async function main() {
  const unknown = only.filter((id) => !TESTKIT.some((c) => c.id === id));
  if (unknown.length) throw new Error(`Unknown test-kit case(s): ${unknown.join(", ")}`);
  const cases = TESTKIT.filter((c) => !only.length || only.includes(c.id));
  console.log(`Running ${cases.length} test-kit case(s) against ${BASE}\n`);
  let failed = 0;
  for (const c of cases) {
    try {
      const r = await runCase(c);
      if (!r.ok) failed++;
      console.log(
        `${r.ok ? "PASS" : "FAIL"} ${r.id}  verdict=${r.verdict} (expected ${r.expected})  reason=${r.reason} (expected ${r.expectedReason})  ${r.seconds}s`,
      );
      console.log(`       findings: ${r.findings.join(", ")}`);
      if (r.missingRules.length) console.log(`       missing rules: ${r.missingRules.join(", ")}`);
      console.log(`       complaints: ${r.filed.join(", ")} (demo: nothing emailed to the insurer or IRDAI)`);
    } catch (e) {
      failed++;
      console.log(`ERROR ${c.id}  ${(e as Error).message}`);
    }
  }
  console.log(`\n${cases.length - failed}/${cases.length} passed`);
  process.exit(failed ? 1 : 0);
}

main();
