import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import { randomBytes, createHash } from "node:crypto";
import assert from "node:assert/strict";
config({ path: ".env.local", quiet: true });
if (process.env.ALLOW_LIVE_AUTH_TESTS !== "1" || !process.env.AUTH_TEST_ORIGIN)
  throw new Error(
    "Set ALLOW_LIVE_AUTH_TESTS=1 and AUTH_TEST_ORIGIN to a running ClaimBack URL. This creates and cleans up isolated test users and cases; no emails are sent.",
  );
const url = process.env.NEXT_PUBLIC_SUPABASE_URL,
  key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const client = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const ids = [],
  clients = [];
let checks = 0;
const ok = (r) => {
  if (r.error) throw new Error(r.error.message);
  return r.data;
};
try {
  const source = client(),
    outsider = client(),
    fresh = client();
  clients.push(source, outsider, fresh);
  const a = ok(await source.auth.signInAnonymously()).user;
  ids.push(a.id);
  const o = ok(await outsider.auth.signInAnonymously()).user;
  ids.push(o.id);
  const email = `claimback-auth-test-${randomBytes(8).toString("hex")}@example.test`;
  const target = ok(
    await admin.auth.admin.createUser({ email, email_confirm: true, user_metadata: { test_fixture: true } }),
  ).user;
  ids.push(target.id);
  const c = ok(
    await source
      .from("cases")
      .insert({ owner: a.id, patient: "ClaimBack isolated auth test", status: "done" })
      .select("id")
      .single(),
  );
  const existing = ok(
    await admin
      .from("cases")
      .insert({ owner: target.id, patient: "ClaimBack isolated saved test", status: "done" })
      .select("id")
      .single(),
  );
  ok(await source.from("case_events").insert({ case_id: c.id, type: "sent_to_company", happened_on: "2026-12-07" }));
  assert.equal((await outsider.from("cases").select("id").eq("id", c.id)).data.length, 0);
  checks++;
  assert.ok((await source.from("cases").update({ owner: o.id }).eq("id", c.id)).error);
  checks++;
  const token = randomBytes(32).toString("hex"),
    hash = createHash("sha256").update(token).digest("hex");
  ok(
    await admin
      .from("case_email_handoffs")
      .insert({ owner: a.id, token_hash: hash, email, expires_at: new Date(Date.now() + 3600000).toISOString() }),
  );
  assert.ok((await source.rpc("claim_email_cases", { p_token_hash: hash, p_user: target.id })).error);
  checks++;
  assert.equal(ok(await admin.rpc("claim_email_cases", { p_token_hash: hash, p_user: o.id })), -1);
  checks++;
  ok(
    await admin
      .from("case_email_handoffs")
      .update({ expires_at: new Date(Date.now() - 1000).toISOString() })
      .eq("owner", a.id),
  );
  assert.equal(ok(await admin.rpc("claim_email_cases", { p_token_hash: hash, p_user: target.id })), -1);
  checks++;
  ok(
    await admin
      .from("case_email_handoffs")
      .update({ expires_at: new Date(Date.now() + 3600000).toISOString() })
      .eq("owner", a.id),
  );
  const link = ok(await admin.auth.admin.generateLink({ type: "magiclink", email }));
  const host = process.env.AUTH_TEST_ORIGIN || "http://localhost:3102";
  const confirmed = await fetch(host + "/auth/callback", {
    method: "POST",
    headers: { origin: host, "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token_hash: link.properties.hashed_token, type: "email", handoff: token }),
    redirect: "manual",
  });
  assert.equal(confirmed.status, 303);
  assert.equal(confirmed.headers.get("location"), host + "/cases?auth=success");
  checks++;
  const cookies = confirmed.headers
    .getSetCookie()
    .map((x) => x.split(";")[0])
    .join("; ");
  assert.ok(cookies.includes("auth-token"));
  checks++;
  const cases = await fetch(host + "/cases", { headers: { cookie: cookies } });
  assert.equal(cases.status, 200);
  assert.ok((await cases.text()).includes("ClaimBack isolated auth test"));
  checks++;
  const unsigned = await fetch(host + "/cases");
  assert.ok(!(await unsigned.text()).includes("ClaimBack isolated auth test"));
  checks++;
  const second = ok(await admin.auth.admin.generateLink({ type: "magiclink", email }));
  ok(await fresh.auth.verifyOtp({ token_hash: second.properties.hashed_token, type: "email" }));
  checks++;

  assert.equal(ok(await admin.rpc("claim_email_cases", { p_token_hash: hash, p_user: target.id })), -1);
  checks++;
  assert.equal(ok(await fresh.from("cases").select("id").in("id", [c.id, existing.id])).length, 2);
  checks++;
  assert.equal(ok(await fresh.from("case_events").select("id").eq("case_id", c.id)).length, 1);
  checks++;
  assert.equal(ok(await source.from("cases").select("id").eq("id", c.id)).length, 0);
  checks++;
  const old = ok(
    await admin
      .from("cases")
      .insert([
        { owner: a.id, status: "done", created_at: "1899-01-01" },
        { owner: target.id, status: "done", created_at: "1899-01-01" },
      ])
      .select("id,owner"),
  );
  const ancient = ok(await admin.from("cases").select("id").lt("created_at", "1900-01-01"));
  assert.deepEqual(ancient.map((x) => x.id).sort(), old.map((x) => x.id).sort());
  assert.equal(ok(await admin.rpc("delete_expired_anonymous_cases", { p_cutoff: "1900-01-01" })), 1);
  checks++;
  const retained = ok(
    await admin
      .from("cases")
      .select("id,owner")
      .in(
        "id",
        old.map((x) => x.id),
      ),
  );
  assert.equal(retained.length, 1);
  assert.equal(retained[0].owner, target.id);
  checks++;
  console.log(
    JSON.stringify({
      result: "passed",
      checks,
      coverage: [
        "fresh-device token verification",
        "cross-user isolation",
        "owner reassignment blocked",
        "handoff RPC restricted",
        "anonymous destination rejected",
        "expiry",
        "atomic transfer",
        "replay prevention",
        "existing cases retained",
        "child events retained",
        "original owner access removed",
        "verified cases survive retention",
      ],
    }),
  );
} finally {
  for (const c of clients) await c.auth.signOut({ scope: "global" }).catch(() => {});
  for (const id of ids) ok(await admin.auth.admin.deleteUser(id));
  console.log("Isolated test users and cases cleaned up.");
}
