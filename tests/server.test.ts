/**
 * Server modules around the core engine: escalation reminders, email transport, API guards and limits,
 * structured logging, health checks, and translation completeness. The database and network are faked.
 */
import { readFileSync } from "node:fs";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// ---------- a chainable fake of the Supabase client ----------
type Call = { table: string; op: string; args: unknown[] };
const calls: Call[] = [];
let results: Record<string, { data?: unknown; error?: unknown; count?: number }> = {};
let rpcResult: { data: unknown; error: unknown } = { data: true, error: null };

/** Every query method returns the builder; awaiting it resolves to results[`${table}.${firstOp}`]. */
function builder(table: string) {
  let first = "";
  const b: Record<string | symbol, unknown> = {};
  const proxy: object = new Proxy(b, {
    get(_t, prop) {
      if (prop === "then") {
        const r = results[`${table}.${first}`] ?? { data: null, error: null };
        return (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => Promise.resolve(r).then(res, rej);
      }
      return (...args: unknown[]) => {
        if (!first) first = String(prop);
        calls.push({ table, op: String(prop), args });
        return proxy;
      };
    },
  });
  return proxy;
}
const fakeDb = {
  from: (t: string) => builder(t),
  rpc: async (name: string, args: unknown) => {
    calls.push({ table: "rpc", op: name, args: [args] });
    return rpcResult;
  },
  storage: { getBucket: async () => results["storage.getBucket"] ?? { data: { public: false }, error: null } },
};
vi.mock("@/lib/supabase/admin", () => ({ supabaseAdmin: () => fakeDb }));
vi.mock("@/lib/supabase/server", () => ({ hasSupabase: () => false, supabaseServer: async () => ({}) }));

beforeEach(() => {
  calls.length = 0;
  results = {};
  rpcResult = { data: true, error: null };
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const req = (headers: Record<string, string>) => new NextRequest("https://claimback.test/api/x", { method: "POST", headers });

// ---------- email ----------
describe("email transport", () => {
  it("is off without settings, Resend with a key and sender", async () => {
    const { mailEnabled, mailTransport } = await import("@/lib/mailer");
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("SMTP_PASS", "");
    vi.stubEnv("RESEND_API_KEY", "");
    expect(mailEnabled()).toBe(false);
    expect(mailTransport()).toBe("off");
    vi.stubEnv("RESEND_API_KEY", "re_test_value");
    vi.stubEnv("COMPLAINT_FROM", "ClaimBack <claims@example.com>");
    expect(mailTransport()).toBe("resend");
  });

  it("sends through Resend with a safe display name and the idempotency key", async () => {
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("RESEND_API_KEY", "re_test_value");
    vi.stubEnv("COMPLAINT_FROM", "ClaimBack <claims@example.com>");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: "em_1" }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { sendMail } = await import("@/lib/mailer");
    const out = await sendMail({ fromName: 'Meera "Rao"\r\nBcc: x@evil.test', to: ["grievance@insurer.test"], replyTo: "meera@example.com", subject: "s", text: "t", html: "h", idempotencyKey: "complaint:1" });
    expect(out.id).toBe("em_1");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>)["idempotency-key"]).toBe("complaint:1");
    const body = JSON.parse(String(init.body));
    // Header injection characters are stripped from the display name.
    expect(body.from).toBe("Meera Rao Bcc: x@evil.test via ClaimBack <claims@example.com>");
    expect(body.from).not.toMatch(/[\r\n"]/);
  });

  it("reports a provider error with its status", async () => {
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("RESEND_API_KEY", "re_test_value");
    vi.stubEnv("COMPLAINT_FROM", "claims@example.com");
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ message: "invalid to" }), { status: 422 }));
    const { sendMail } = await import("@/lib/mailer");
    await expect(sendMail({ fromName: "A", to: ["bad"], replyTo: "a@b.c", subject: "s", text: "t", html: "h", idempotencyKey: "k" })).rejects.toMatchObject({ message: "invalid to", status: 422 });
  });

  it("escapes HTML in the letter body", async () => {
    const { complaintHtml } = await import("@/lib/mailer");
    const html = complaintHtml({ intro: "i", body: "<script>alert(1)</script> & co", footer: "f" });
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt; &amp; co");
    expect(html).not.toContain("<script>");
  });
});

// ---------- escalation reminders ----------
describe("escalation reminders", () => {
  const row = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    case_id: `case-${id}`,
    from_name: "Meera",
    reply_to: "meera.rao@gmail.com",
    recipient: "grievance@insurer.test",
    created_at: "2026-11-01T00:00:00Z",
    cases: { insurer: "Suraksha Health", claim_number: "CL/1", case_events: [] },
    ...extra,
  });

  it("emails once per overdue complaint, skips ones that moved on, and marks each as reminded", async () => {
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("RESEND_API_KEY", "re_test_value");
    vi.stubEnv("COMPLAINT_FROM", "claims@example.com");
    const sent: { subject: string; to: string[] }[] = [];
    vi.stubGlobal("fetch", async (_u: string, init: RequestInit) => {
      sent.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify({ id: "em" }), { status: 200 });
    });
    results["complaints.select"] = {
      data: [
        row("a"),
        row("b", { cases: { insurer: "X", claim_number: null, case_events: [{ type: "reply_received" }] } }), // they replied
        row("c", { reply_to: "meera@example.com" }), // demo address: never emailed
      ],
      error: null,
    };
    vi.resetModules();
    const { sendEscalationReminders } = await import("@/lib/reminders");
    const out = await sendEscalationReminders(Date.parse("2026-12-06T00:00:00Z"));
    expect(out).toEqual({ checked: 3, sent: 1 });
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toEqual(["meera.rao@gmail.com"]);
    expect(sent[0].subject).toContain("Suraksha Health");
    // All three are marked, so nobody is reminded twice.
    expect(calls.filter((c) => c.table === "complaints" && c.op === "update")).toHaveLength(3);
    // Only complaints at least 14 days old are fetched.
    const lte = calls.find((c) => c.op === "lte");
    expect(lte?.args[1]).toBe("2026-11-22T00:00:00.000Z");
  });

  it("does nothing when email is off", async () => {
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("RESEND_API_KEY", "");
    const { sendEscalationReminders } = await import("@/lib/reminders");
    expect(await sendEscalationReminders()).toEqual({ checked: 0, sent: 0 });
    expect(calls).toHaveLength(0);
  });
});

// ---------- API guards and limits ----------
describe("API helpers", () => {
  it("error responses are never cached and say when to retry", async () => {
    const { err } = await import("@/lib/api");
    const r = err(429, "rate_limited");
    expect(r.status).toBe(429);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(Number(r.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(err(503, "busy", { retryAfter: 20 }).headers.get("retry-after")).toBe("20");
    expect(await err(404, "not_found").json()).toEqual({ error: "not_found" });
  });

  it("refuses cross-origin writes before anything else", async () => {
    const { guard } = await import("@/lib/api");
    const g = await guard(req({ origin: "https://evil.example", host: "claimback.test" }));
    expect("res" in g && g.res?.status).toBe(403);
  });

  it("needs a session for same-origin writes", async () => {
    const { guard } = await import("@/lib/api");
    const g = await guard(req({ origin: "https://claimback.test", host: "claimback.test" }));
    expect("res" in g && g.res?.status).toBe(401);
  });

  it("checks case ownership, rejecting malformed ids without a query", async () => {
    const { ownsCase } = await import("@/lib/api");
    expect(await ownsCase("u1", "1' OR '1'='1")).toBe(false);
    expect(calls).toHaveLength(0);
    results["cases.select"] = { data: { owner: "u1" }, error: null };
    expect(await ownsCase("u1", "6df0bfea-2324-4a40-bc5c-c893688164c4")).toBe(true);
    expect(await ownsCase("u2", "6df0bfea-2324-4a40-bc5c-c893688164c4")).toBe(false);
  });

  it("per-IP limits store only a salted hash of the IP, and fail open if the counter is down", async () => {
    const { withinIpLimit } = await import("@/lib/api");
    expect(await withinIpLimit(req({ "x-forwarded-for": "203.0.113.7" }), "ip_ask")).toBe(true);
    const args = calls.find((c) => c.op === "bump_rate_limit_bucket")!.args[0] as { p_owner: string; p_limit: number };
    expect(args.p_owner).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(args.p_owner).not.toContain("203");
    expect(args.p_limit).toBe(60);
    rpcResult = { data: false, error: null };
    expect(await withinIpLimit(req({ "x-forwarded-for": "203.0.113.7" }), "ip_ask")).toBe(false);
    rpcResult = { data: null, error: { message: "down" } };
    expect(await withinIpLimit(req({ "x-forwarded-for": "203.0.113.7" }), "ip_ask")).toBe(true);
  });

  it("claims a case for analysis atomically, with a fallback for the older schema", async () => {
    const { claimForAnalysis } = await import("@/lib/api");
    rpcResult = { data: false, error: null };
    expect(await claimForAnalysis("u1", "c1")).toBe(false);
    rpcResult = { data: null, error: { message: "no function" } };
    results["cases.update"] = { data: [{ id: "c1" }], error: null };
    expect(await claimForAnalysis("u1", "c1")).toBe(true);
    expect(calls.some((c) => c.op === "in" && JSON.stringify(c.args[1]) === '["new","error"]')).toBe(true);
  });
});

// ---------- logging ----------
describe("structured logs", () => {
  it("writes one JSON line per event with the request id and route", async () => {
    const { logger, requestId, errMessage } = await import("@/lib/log");
    const spy = vi.spyOn(console, "warn").mockImplementation(() => {});
    logger("rid1", "/api/x").warn("slow", { ms2: 1 });
    const line = JSON.parse(spy.mock.calls[0][0] as string);
    expect(line).toMatchObject({ level: "warn", rid: "rid1", route: "/api/x", msg: "slow", ms2: 1 });
    spy.mockRestore();
    expect(requestId(new Headers({ "x-vercel-id": "bom1::abc123" }))).toBe("abc123");
    expect(errMessage(new Error("x".repeat(500)))).toHaveLength(300);
  });
});

// ---------- health ----------
describe("health checks", () => {
  it("is ready when the database and a private bucket answer, and reports failures", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-test-value-123");
    vi.resetModules();
    results["cases.select"] = { data: null, error: null, count: 3 };
    results["reason_examples.select"] = { data: null, error: null, count: 90 };
    const h = await import("@/lib/health");
    expect(await h.isReady()).toBe(true);
    const rep = await h.healthReport();
    expect(rep.checks).toMatchObject({ database: "ok", classifier: "ok", storage: "ok" });

    vi.resetModules();
    results["storage.getBucket"] = { data: { public: true }, error: null }; // a public bucket is a failure
    const h2 = await import("@/lib/health");
    expect(await h2.isReady()).toBe(false);
    expect((await h2.healthReport()).status).toBe("degraded");
  });
});

// ---------- translations ----------
describe("translations", () => {
  const keys = (o: unknown, p = ""): string[] =>
    o && typeof o === "object" && !Array.isArray(o) ? Object.entries(o).flatMap(([k, v]) => keys(v, p ? `${p}.${k}` : k)) : [p];
  const load = (l: string) => JSON.parse(readFileSync(`lib/i18n/${l}.json`, "utf8"));
  const en = keys(load("en")).sort();

  it.each(["kn", "hi"])("%s has every English string, and no extra ones", (l) => {
    const other = keys(load(l)).sort();
    expect(en.filter((k) => !other.includes(k))).toEqual([]);
    expect(other.filter((k) => !en.includes(k))).toEqual([]);
  });

  it.each(["kn", "hi"])("%s keeps the same {placeholders} as English", (l) => {
    const E = load("en");
    const O = load(l);
    const get = (o: Record<string, unknown>, k: string) => k.split(".").reduce<unknown>((x, p) => (x as Record<string, unknown>)?.[p], o);
    const ph = (v: unknown) => (typeof v === "string" ? (v.match(/\{[a-z]+\}/gi) ?? []).sort().join() : "");
    const off = en.filter((k) => ph(get(E, k)) !== ph(get(O, k)));
    expect(off).toEqual([]);
  });
});
