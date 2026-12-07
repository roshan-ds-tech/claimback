import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
const { verifyOtp, exchangeCodeForSession, rpc } = vi.hoisted(() => ({
  verifyOtp: vi.fn(),
  exchangeCodeForSession: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({ supabaseServer: () => ({ auth: { verifyOtp, exchangeCodeForSession } }) }));
vi.mock("@/lib/supabase/admin", () => ({ supabaseAdmin: () => ({ rpc }) }));
import { GET, POST } from "@/app/auth/callback/route";
const url = "https://claimback.test";
const token = "a".repeat(64),
  handoff = "b".repeat(64);
const request = (values: Record<string, string>, origin = url) =>
  new NextRequest(url + "/auth/callback", {
    method: "POST",
    headers: { host: "claimback.test", origin },
    body: new URLSearchParams(values),
  });
beforeEach(() => {
  vi.resetAllMocks();
  verifyOtp.mockResolvedValue({
    data: { user: { id: "verified", is_anonymous: false, email_confirmed_at: "2026-12-07" } },
    error: null,
  });
  exchangeCodeForSession.mockResolvedValue({ error: null });
  rpc.mockResolvedValue({ data: 2, error: null });
});
it("verifies a token on a fresh device and binds the verified user to the handoff", async () => {
  const result = await POST(request({ token_hash: token, type: "email", handoff }));
  expect(verifyOtp).toHaveBeenCalledWith({ token_hash: token, type: "email" });
  expect(rpc).toHaveBeenCalledWith("claim_email_cases", {
    p_user: "verified",
    p_token_hash: createHash("sha256").update(handoff).digest("hex"),
  });
  expect(result.headers.get("location")).toBe(url + "/cases?auth=success");
  expect(result.status).toBe(303);
});
it.each(["https://evil.test", "null"])("rejects cross-origin verification from %s", async (origin) => {
  expect((await POST(request({ token_hash: token, type: "email" }, origin))).headers.get("location")).toContain(
    "auth=failed",
  );
  expect(verifyOtp).not.toHaveBeenCalled();
});
it.each(["expired", "anonymous", "unconfirmed"])("never transfers cases after %s verification", async (kind) => {
  verifyOtp.mockResolvedValue(
    kind === "expired"
      ? { data: {}, error: new Error("expired") }
      : {
          data: {
            user: {
              id: "owner",
              is_anonymous: kind === "anonymous",
              email_confirmed_at: kind === "unconfirmed" ? null : "date",
            },
          },
          error: null,
        },
  );
  expect((await POST(request({ token_hash: token, type: "email", handoff }))).headers.get("location")).toContain(
    "auth=failed",
  );
  expect(rpc).not.toHaveBeenCalled();
});
it("reports transfer failure without pretending cases were saved", async () => {
  rpc.mockResolvedValue({ data: -1, error: null });
  expect((await POST(request({ token_hash: token, type: "email", handoff }))).headers.get("location")).toContain(
    "auth=transfer_failed",
  );
});
it("does not exchange an empty or provider-error legacy link", async () => {
  await GET(new NextRequest(url + "/auth/callback?next=https://evil.test"));
  expect(exchangeCodeForSession).not.toHaveBeenCalled();
});
it("ignores unsafe redirects and reports failed legacy exchanges", async () => {
  exchangeCodeForSession.mockResolvedValue({ error: new Error("missing verifier") });
  expect((await GET(new NextRequest(url + "/auth/callback?code=old&next=//evil.test"))).headers.get("location")).toBe(
    url + "/cases?auth=failed",
  );
});
