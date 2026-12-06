/**
 * Security and data-isolation checks against a running ClaimBack (default: the live site).
 * Two anonymous users, A and B. A creates a case and uploads a file; B tries every way to reach it.
 * Also checks CSRF, gateway rules, admin protection and security headers. Exits non-zero on any failure.
 * No Gemini calls and no emails: the case is never analysed, and it is deleted at the end.
 *   npm run test:security        BASE_URL=http://localhost:3100 npm run test:security
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { anonymousSession, ANON, authCookie, BASE, SB_URL } from "./lib/session";

const PDF = Buffer.from("%PDF-1.7\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
const OVERSIZED_BODY_BYTES = 2_000_000;

let passed = 0;
let failed = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  (${detail})` : ""}`);
};

type User = { sb: SupabaseClient; headers: { cookie: string; origin: string } };

/** An anonymous visitor, with a Supabase client acting as them (so row-level security applies). */
async function anonUser(): Promise<User> {
  const session = await anonymousSession();
  const sb = createClient(SB_URL, ANON, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${session.access_token}` } },
  });
  return { sb, headers: { cookie: authCookie(session), origin: BASE } };
}

/** User A creates a case and uploads one file. Returns the case id and the file's storage path. */
async function createCaseAs(A: User): Promise<{ id: string; path: string }> {
  const res = await fetch(`${BASE}/api/cases`, {
    method: "POST",
    headers: { ...A.headers, "content-type": "application/json" },
    body: JSON.stringify({
      language: "en",
      files: [{ kind: "letter", name: "letter.pdf", type: "application/pdf", size: PDF.length }],
    }),
  });
  check("user A can create a case", res.ok, String(res.status));
  const { id, uploads } = (await res.json()) as { id: string; uploads: { signedUrl: string }[] };
  const form = new FormData();
  form.append("", new Blob([new Uint8Array(PDF)], { type: "application/pdf" }), "letter.pdf");
  const put = await fetch(uploads[0].signedUrl, { method: "PUT", body: form });
  check("user A can upload to its own signed URL", put.ok, String(put.status));
  return { id, path: `${id}/letter__letter.pdf` };
}

/** Through the API, user B must not see or change A's case. */
async function apiIsolation(A: User, B: User, id: string) {
  const get = async (h: Record<string, string>) => (await fetch(`${BASE}/api/cases/${id}`, { headers: h })).status;
  check("A can read its own case", (await get(A.headers)) === 200);
  check("B cannot read A's case (API)", (await get(B.headers)) === 404);
  check("a visitor with no session cannot read A's case", (await get({})) === 404);
  const bPost = async (p: string, body: unknown) =>
    (
      await fetch(`${BASE}/api/cases/${id}${p}`, {
        method: "POST",
        headers: { ...B.headers, "content-type": "application/json" },
        body: JSON.stringify(body),
      })
    ).status;
  check(
    "B cannot add events to A's case",
    (await bPost("/events", { type: "sent_to_company", happened_on: "2026-12-01" })) === 404,
  );
  check(
    "B cannot ask questions about A's case",
    [403, 404, 409].includes(await bPost("/ask", { question: "what is covered?", lang: "en" })),
  );
  check("B cannot start A's analysis", [403, 404].includes(await bPost("/analyze", {})));
  const form = new FormData();
  form.set(
    "payload",
    JSON.stringify({
      level: "bima_bharosa",
      name: "Mallory",
      email: "m@example.com",
      body: "x".repeat(100),
      consent: true,
    }),
  );
  const comp = await fetch(`${BASE}/api/cases/${id}/complaint`, { method: "POST", headers: B.headers, body: form });
  check("B cannot file a complaint on A's case", comp.status === 404, String(comp.status));
  const del = await fetch(`${BASE}/api/cases/${id}`, { method: "DELETE", headers: B.headers });
  check("B cannot delete A's case", del.status === 404, String(del.status));
}

/** Straight to Postgres as B: row-level security must hide A's rows, complaints and counters. */
async function rowLevelSecurity(A: User, B: User, id: string) {
  const { data: rows } = await B.sb.from("cases").select("id").eq("id", id);
  check("RLS: B sees 0 rows of A's case in Postgres", (rows ?? []).length === 0);
  const { data: allRows } = await B.sb.from("cases").select("id").eq("is_sample", false);
  check("RLS: B sees no one else's cases at all", (allRows ?? []).length === 0, `${(allRows ?? []).length} rows`);
  const { error: upErr } = await B.sb.from("cases").update({ verdict: "strong" }).eq("id", id);
  const { data: after } = await A.sb.from("cases").select("verdict").eq("id", id).single();
  check("RLS: B cannot modify A's case", !upErr && after?.verdict == null);
  const { data: comps } = await B.sb.from("complaints").select("id");
  check("RLS: B cannot read complaints", (comps ?? []).length === 0);
  const { data: rl } = await B.sb.from("rate_limits").select("*");
  check("RLS: rate-limit counters are not readable", (rl ?? []).length === 0);
}

/** Uploads are private: B can't download or list them, and there is no public URL. */
async function privateStorage(B: User, id: string, path: string) {
  const { data: dl } = await B.sb.storage.from("uploads").download(path);
  check("storage: B cannot download A's file", !dl);
  const { data: listing } = await B.sb.storage.from("uploads").list(id);
  check("storage: B cannot list A's folder", (listing ?? []).length === 0);
  const pub = await fetch(`${SB_URL}/storage/v1/object/public/uploads/${path}`);
  check("storage: no public URL for uploads", pub.status >= 400, String(pub.status));
}

/** Cross-site requests, the API gateway's rules, the admin area and the cron job. */
async function gatewayAndAdmin(A: User, id: string) {
  const csrf = await fetch(`${BASE}/api/cases/${id}`, {
    method: "DELETE",
    headers: { cookie: A.headers.cookie, origin: "https://evil.example" },
  });
  check("CSRF: a cross-origin delete is refused", csrf.status === 403, String(csrf.status));
  check("gateway: wrong method → 405", (await fetch(`${BASE}/api/health`, { method: "PUT" })).status === 405);
  check("gateway: unknown API route → 404", (await fetch(`${BASE}/api/../../etc/passwd`)).status >= 400);
  const big = await fetch(`${BASE}/api/cases`, {
    method: "POST",
    headers: { ...A.headers, "content-type": "application/json", "content-length": String(OVERSIZED_BODY_BYTES) },
    body: "x".repeat(OVERSIZED_BODY_BYTES),
  });
  check("gateway: oversized body → 413", big.status === 413, String(big.status));
  check(
    "gateway: malformed id → 404",
    (await fetch(`${BASE}/api/cases/1' OR '1'='1`, { headers: A.headers })).status === 404,
  );
  const adminPage = await fetch(`${BASE}/admin`, { redirect: "manual" });
  check("admin: dashboard redirects without a session", [307, 308].includes(adminPage.status));
  const wrong = await fetch(`${BASE}/api/admin/login`, {
    method: "POST",
    headers: { origin: BASE, "content-type": "application/json" },
    body: JSON.stringify({ password: "guess-1234567" }),
  });
  check("admin: wrong password → 401", wrong.status === 401);
  const forged = await fetch(`${BASE}/admin`, {
    headers: { cookie: "cb_admin=9999999999999.forged" },
    redirect: "manual",
  });
  check("admin: a forged session cookie is rejected", [307, 308].includes(forged.status));
  const cron = await fetch(`${BASE}/api/cron/cleanup`);
  check("cron: cleanup needs the secret", cron.status === 401);
}

/** Browser-facing security headers, and no caching of private API answers. */
async function securityHeaders(A: User, id: string) {
  const h = (await fetch(`${BASE}/`)).headers;
  const csp = h.get("content-security-policy") ?? "";
  check("headers: Content-Security-Policy", /default-src 'self'/.test(csp));
  check(
    "headers: frame-ancestors 'none' and X-Frame-Options DENY",
    /frame-ancestors 'none'/.test(csp) && h.get("x-frame-options") === "DENY",
  );
  check("headers: HSTS", /max-age=\d+/.test(h.get("strict-transport-security") ?? "") || !BASE.startsWith("https"));
  check("headers: nosniff", h.get("x-content-type-options") === "nosniff");
  check("headers: no X-Powered-By", !h.get("x-powered-by"));
  const api = (await fetch(`${BASE}/api/cases/${id}`, { headers: A.headers })).headers;
  check("headers: private API responses are no-store", /no-store/.test(api.get("cache-control") ?? ""));
}

/** A deletes the case; its files must be gone too. */
async function cleanUp(A: User, id: string) {
  const own = await fetch(`${BASE}/api/cases/${id}`, { method: "DELETE", headers: A.headers });
  check("A can delete its own case (and its files)", own.ok, String(own.status));
  const { data: gone } = await A.sb.storage.from("uploads").list(id);
  check("deleting a case removes its files", (gone ?? []).length === 0);
}

async function main() {
  console.log(`Security checks against ${BASE}\n`);
  const A = await anonUser();
  const B = await anonUser();
  const { id, path } = await createCaseAs(A);
  await apiIsolation(A, B, id);
  await rowLevelSecurity(A, B, id);
  await privateStorage(B, id, path);
  await gatewayAndAdmin(A, id);
  await securityHeaders(A, id);
  await cleanUp(A, id);
  console.log(`\n${passed}/${passed + failed} checks passed${failed ? ` — ${failed} FAILED` : ""}`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
