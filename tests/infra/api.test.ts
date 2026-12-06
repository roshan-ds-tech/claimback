import { NextRequest } from "next/server";
import { z } from "zod";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fake, resetFake } from "../helpers/fake-supabase";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => import("../helpers/fake-supabase"));
vi.mock("@/lib/supabase/server", () => ({ hasSupabase: () => false, supabaseServer: async () => ({}) }));

beforeEach(resetFake);

const req = (headers: Record<string, string>) =>
  new NextRequest("https://claimback.test/api/x", { method: "POST", headers });

describe("API helpers", () => {
  it("error responses are never cached and say when to retry", async () => {
    const { err } = await import("@/lib/infra/api");
    const r = err(429, "rate_limited");
    expect(r.status).toBe(429);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(Number(r.headers.get("retry-after"))).toBeGreaterThan(0);
    expect(err(503, "busy", { retryAfter: 20 }).headers.get("retry-after")).toBe("20");
    expect(await err(404, "not_found").json()).toEqual({ error: "not_found" });
  });

  it("refuses cross-origin writes before anything else", async () => {
    const { authorize: guard } = await import("@/lib/infra/api");
    const g = await guard(req({ origin: "https://evil.example", host: "claimback.test" }));
    expect("res" in g && g.res?.status).toBe(403);
  });

  it("needs a session for same-origin writes", async () => {
    const { authorize: guard } = await import("@/lib/infra/api");
    const g = await guard(req({ origin: "https://claimback.test", host: "claimback.test" }));
    expect("res" in g && g.res?.status).toBe(401);
  });

  it("checks case ownership, rejecting malformed ids without a query", async () => {
    const { ownsCase } = await import("@/lib/infra/api");
    expect(await ownsCase("u1", "1' OR '1'='1")).toBe(false);
    expect(fake.calls).toHaveLength(0);
    fake.results["cases.select"] = { data: { owner: "u1" }, error: null };
    expect(await ownsCase("u1", "6df0bfea-2324-4a40-bc5c-c893688164c4")).toBe(true);
    expect(await ownsCase("u2", "6df0bfea-2324-4a40-bc5c-c893688164c4")).toBe(false);
  });

  it("per-IP limits store only a salted hash of the IP, and fail open if the counter is down", async () => {
    const { withinIpLimit } = await import("@/lib/infra/api");
    expect(await withinIpLimit(req({ "x-forwarded-for": "203.0.113.7" }), "ip_ask")).toBe(true);
    const args = fake.calls.find((c) => c.op === "bump_rate_limit_bucket")!.args[0] as {
      p_owner: string;
      p_limit: number;
    };
    expect(args.p_owner).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(args.p_owner).not.toContain("203");
    expect(args.p_limit).toBe(60);
    fake.rpcResult = { data: false, error: null };
    expect(await withinIpLimit(req({ "x-forwarded-for": "203.0.113.7" }), "ip_ask")).toBe(false);
    fake.rpcResult = { data: null, error: { message: "down" } };
    expect(await withinIpLimit(req({ "x-forwarded-for": "203.0.113.7" }), "ip_ask")).toBe(true);
  });

  it("claims a case for analysis atomically, and refuses if the claim can't be made", async () => {
    const { claimForAnalysis } = await import("@/lib/infra/api");
    fake.rpcResult = { data: true, error: null };
    expect(await claimForAnalysis("u1", "c1")).toBe(true);
    fake.rpcResult = { data: false, error: null };
    expect(await claimForAnalysis("u1", "c1")).toBe(false);
    fake.rpcResult = { data: null, error: { message: "down" } };
    expect(await claimForAnalysis("u1", "c1")).toBe(false); // never start an analysis we couldn't claim
  });
});

describe("request helpers", () => {
  const jsonReq = (body: string) =>
    new NextRequest("https://claimback.test/api/x", {
      method: "POST",
      body,
      headers: { "content-type": "application/json" },
    });

  it("readJson returns the data, or a 400 naming the bad fields", async () => {
    const { readJson } = await import("@/lib/infra/api");
    const Schema = z.object({ level: z.enum(["company"]), n: z.number() });
    const ok = await readJson(jsonReq('{"level":"company","n":1}'), Schema);
    expect("data" in ok && ok.data).toEqual({ level: "company", n: 1 });
    const bad = await readJson(jsonReq('{"level":"court"}'), Schema);
    expect("res" in bad && bad.res.status).toBe(400);
    expect("res" in bad && (await bad.res.json()).fields).toEqual(["level", "n"]);
    const broken = await readJson(jsonReq("{not json"), Schema);
    expect("res" in broken && broken.res.status).toBe(400);
  });

  it("parseJsonOrNull never throws", async () => {
    const { parseJsonOrNull } = await import("@/lib/infra/api");
    expect(parseJsonOrNull('{"a":1}')).toEqual({ a: 1 });
    expect(parseJsonOrNull("{bad")).toBeNull();
    expect(parseJsonOrNull(null)).toBeNull();
  });

  it("authorize checks the origin first, then the session", async () => {
    const { authorize } = await import("@/lib/infra/api");
    const cross = await authorize(req({ origin: "https://evil.example", host: "claimback.test" }));
    expect("res" in cross && cross.res.status).toBe(403);
    const noSession = await authorize(req({ origin: "https://claimback.test", host: "claimback.test" }), {
      ip: "ip_ask",
    });
    expect("res" in noSession && noSession.res.status).toBe(401);
  });
});
