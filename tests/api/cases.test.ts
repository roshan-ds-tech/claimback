import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";
import { fake, resetFake } from "../helpers/fake-supabase";
import { POST as create } from "@/app/api/cases/route";
import { POST as ask } from "@/app/api/cases/[id]/ask/route";
import { MAX_UPLOAD_BYTES } from "@/lib/uploads";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => import("../helpers/fake-supabase"));
vi.mock("@/lib/infra/env", () => ({ features: () => ({ serverDb: true }), env: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({
  hasSupabase: () => true,
  supabaseServer: () => ({ auth: { getUser: () => ({ data: { user: { id: "owner" } } }) } }),
}));
vi.mock("@/lib/gemini", () => ({ geminiReady: () => true, askDocuments: vi.fn() }));
vi.mock("@/lib/engine/embed", () => ({ embed: vi.fn().mockRejectedValue(new Error("offline")) }));
const url = "https://claimback.test";
function post(body: unknown, origin = url) {
  return new NextRequest(url, {
    method: "POST",
    headers: { host: "claimback.test", origin },
    body: JSON.stringify(body),
  });
}
const askContext = { params: Promise.resolve({ id: "6df0bfea-2324-4a40-bc5c-c893688164c4" }) };
beforeEach(resetFake);
it.each([0, MAX_UPLOAD_BYTES + 1])("rejects an upload of %i bytes before inserting a case", async (size) => {
  const res = await create(
    post({ language: "en", files: [{ name: "letter.pdf", kind: "letter", type: "application/pdf", size }] }),
  );
  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({ error: "invalid", fields: ["files.0.size"] });
  expect(fake.calls.some((c) => c.op === "insert")).toBe(false);
});
it("refuses a cross-origin create before the rate counter", async () => {
  const res = await create(post({}, "https://elsewhere.test"));
  expect(res.status).toBe(403);
  expect(await res.json()).toEqual({ error: "cross_origin" });
  expect(fake.calls).toHaveLength(0);
});
it("returns the retry header when the IP bucket is exhausted", async () => {
  fake.rpcResult = { data: false, error: null };
  const res = await create(post({}));
  expect(res.status).toBe(429);
  expect(res.headers.get("retry-after")).toMatch(/^[1-9]\d*$/);
  expect(await res.json()).toEqual({ error: "rate_limited" });
});
it("continues to validate the request when the rate counter is down", async () => {
  fake.rpcResult = { data: null, error: { message: "offline" } };
  const res = await create(post({ language: "en", files: [] }));
  expect(res.status).toBe(400);
  expect(await res.json()).toMatchObject({ error: "invalid" });
});
it("returns not_found for another owner's case", async () => {
  fake.results["cases.select"] = { data: { owner: "another-owner" } };
  const res = await ask(post({ lang: "en", question: "What does the letter say?" }), askContext);
  expect(res.status).toBe(404);
  expect(await res.json()).toEqual({ error: "not_found" });
});
it("keeps usable evidence when a stored document or finding is malformed", async () => {
  const { askDocuments } = await import("@/lib/gemini");
  fake.results["cases.select"] = {
    data: {
      owner: "owner",
      status: "done",
      verdict: "worth",
      findings: [{}],
      docs: [{}, { kind: "letter", pages: [{ page: 1, text: "A passage" }] }],
    },
  };
  vi.mocked(askDocuments).mockResolvedValue({
    found: false,
    verified: false,
    citations: [],
    answer: "Ask your insurer.",
  });
  const res = await ask(post({ lang: "en", question: "What does the letter say?" }), askContext);
  expect(res.status).toBe(200);
  expect(askDocuments).toHaveBeenCalledWith(
    expect.objectContaining({
      findings: [],
      sources: [expect.objectContaining({ id: "letter-p1", text: "A passage" })],
    }),
  );
});
