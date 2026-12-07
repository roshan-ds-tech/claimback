import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";
import { fake, resetFake } from "../helpers/fake-supabase";
const { getUser, signInWithOtp } = vi.hoisted(() => ({ getUser: vi.fn(), signInWithOtp: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/infra/env", () => ({ env: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({
  hasSupabase: () => true,
  supabaseServer: () => ({ auth: { getUser, signInWithOtp } }),
}));
vi.mock("@/lib/supabase/admin", () => import("../helpers/fake-supabase"));
import { POST } from "@/app/api/auth/email/route";
const url = "https://claimback.test";
const post = (body: unknown, origin = url) =>
  new NextRequest(url + "/api/auth/email", {
    method: "POST",
    headers: { host: "claimback.test", origin },
    body: JSON.stringify(body),
  });
beforeEach(() => {
  resetFake();
  vi.resetAllMocks();
  getUser.mockResolvedValue({ data: { user: { id: "device", is_anonymous: true } }, error: null });
  signInWithOtp.mockResolvedValue({ error: null });
});
it("records anonymous ownership before sending a cross-device verification link", async () => {
  expect((await POST(post({ email: "Family@EXAMPLE.TEST", mode: "link" }))).status).toBe(200);
  const call = fake.calls.find((c) => c.table === "case_email_handoffs" && c.op === "upsert")!;
  expect(call.args[0]).toMatchObject({
    owner: "device",
    email: "family@example.test",
    token_hash: expect.stringMatching(/^[a-f0-9]{64}$/),
  });
  const link = new URL(signInWithOtp.mock.calls[0][0].options.emailRedirectTo);
  expect(link.origin).toBe(url);
  expect(link.pathname).toBe("/auth/confirm");
  expect(link.searchParams.get("handoff")).toMatch(/^[a-f0-9]{64}$/);
  expect(JSON.stringify(call.args)).not.toContain(link.searchParams.get("handoff"));
});
it("does not send when ownership could not be saved", async () => {
  fake.results["case_email_handoffs.upsert"] = { error: new Error("offline") };
  expect((await POST(post({ email: "family@example.test", mode: "link" }))).status).toBe(503);
  expect(signInWithOtp).not.toHaveBeenCalled();
});
it("removes only the failed request's capability on SMTP failure", async () => {
  signInWithOtp.mockResolvedValue({ error: new Error("SMTP") });
  expect((await POST(post({ email: "family@example.test", mode: "link" }))).status).toBe(503);
  expect(fake.calls).toContainEqual({
    table: "case_email_handoffs",
    op: "eq",
    args: ["token_hash", expect.stringMatching(/^[a-f0-9]{64}$/)],
  });
});
it("never transfers a verified account to a different entered email", async () => {
  getUser.mockResolvedValue({
    data: { user: { id: "verified", is_anonymous: false, email: "owner@example.test" } },
    error: null,
  });
  expect((await POST(post({ email: "other@example.test", mode: "open" }))).status).toBe(409);
  expect(signInWithOtp).not.toHaveBeenCalled();
});
it("rejects cross-origin requests and over-quota attempts before sending", async () => {
  expect((await POST(post({ email: "family@example.test", mode: "link" }, "https://evil.test"))).status).toBe(403);
  fake.rpcResult = { data: false, error: null };
  expect((await POST(post({ email: "family@example.test", mode: "link" }))).status).toBe(429);
  expect(signInWithOtp).not.toHaveBeenCalled();
});
