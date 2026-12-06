import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requestCaseEmail } from "@/lib/supabase/case-email";

const auth = { getSession: vi.fn(), signInAnonymously: vi.fn(), updateUser: vi.fn(), signInWithOtp: vi.fn() };
const sb = { auth } as unknown as SupabaseClient;
const email = "family@example.test",
  redirect = "https://claimback.test/auth/callback?next=/cases";
beforeEach(() => {
  vi.resetAllMocks();
  auth.getSession.mockResolvedValue({ data: { session: { user: { id: "owner" } } }, error: null });
  auth.signInAnonymously.mockResolvedValue({ error: null });
  auth.signInWithOtp.mockResolvedValue({ error: null });
  auth.updateUser.mockResolvedValue({
    data: { user: { id: "owner", is_anonymous: true, new_email: email, email_change_sent_at: "2026-12-06T12:00:00Z" } },
    error: null,
  });
});
describe("case email links", () => {
  it("keeps the anonymous owner while requesting email verification", async () => {
    await requestCaseEmail(sb, " Family@EXAMPLE.TEST ", redirect, "link");
    expect(auth.updateUser).toHaveBeenCalledWith({ email }, { emailRedirectTo: redirect });
    expect(auth.signInAnonymously).not.toHaveBeenCalled();
    expect(auth.signInWithOtp).not.toHaveBeenCalled();
  });
  it("creates a session for a fresh visitor before linking an email", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
    await requestCaseEmail(sb, email, redirect, "link");
    expect(auth.signInAnonymously).toHaveBeenCalledOnce();
    expect(auth.signInAnonymously.mock.invocationCallOrder[0]).toBeLessThan(
      auth.updateUser.mock.invocationCallOrder[0],
    );
  });
  it("sends a magic link when autoconfirm or an existing address made updateUser a no-op", async () => {
    auth.updateUser.mockResolvedValue({
      data: { user: { id: "owner", email, is_anonymous: false, email_confirmed_at: "2026-12-06T12:00:00Z" } },
      error: null,
    });
    await requestCaseEmail(sb, email, redirect, "link");
    expect(auth.signInWithOtp).toHaveBeenCalledWith({
      email,
      options: { emailRedirectTo: redirect, shouldCreateUser: false },
    });
  });
  it("opens an existing account without changing this device's user", async () => {
    await requestCaseEmail(sb, email, redirect, "open");
    expect(auth.updateUser).not.toHaveBeenCalled();
    expect(auth.signInAnonymously).not.toHaveBeenCalled();
  });
  it("rejects a response with no evidence that verification was requested", async () => {
    auth.updateUser.mockResolvedValue({ data: { user: { id: "owner", is_anonymous: true } }, error: null });
    await expect(requestCaseEmail(sb, email, redirect, "link")).rejects.toThrow("confirmation was not requested");
  });
  it.each(["getSession", "signInAnonymously", "updateUser", "signInWithOtp"] as const)(
    "surfaces %s failures",
    async (method) => {
      if (method === "signInAnonymously") auth.getSession.mockResolvedValue({ data: { session: null }, error: null });
      auth[method].mockResolvedValue({ data: {}, error: new Error("email provider unavailable") });
      await expect(requestCaseEmail(sb, email, redirect, method === "signInWithOtp" ? "open" : "link")).rejects.toThrow(
        "email provider unavailable",
      );
    },
  );
});
