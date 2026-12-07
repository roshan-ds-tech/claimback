import { beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requestCaseEmail } from "@/lib/supabase/case-email";
import { emailAction, validHandoff, casesDestination } from "@/lib/supabase/email-flow";
const auth = { signInWithOtp: vi.fn(), updateUser: vi.fn() };
const sb = { auth } as unknown as SupabaseClient;
const redirect = "https://claimback.test/auth/confirm?next=/cases";
beforeEach(() => {
  vi.resetAllMocks();
  auth.signInWithOtp.mockResolvedValue({ error: null });
});
describe("case email sign-in", () => {
  it.each(["link", "open"] as const)(
    "normalizes the address and preserves the session until verification (%s)",
    async (mode) => {
      await requestCaseEmail(sb, " Family@EXAMPLE.TEST ", redirect, mode);
      expect(auth.signInWithOtp).toHaveBeenCalledWith({
        email: "family@example.test",
        options: { emailRedirectTo: redirect, shouldCreateUser: mode === "link" },
      });
      expect(auth.updateUser).not.toHaveBeenCalled();
    },
  );
  it("surfaces SMTP and rate-limit failures", async () => {
    auth.signInWithOtp.mockResolvedValue({ error: new Error("provider unavailable") });
    await expect(requestCaseEmail(sb, "family@example.test", redirect, "link")).rejects.toThrow("provider unavailable");
  });
  it("accepts only email verification actions", () => {
    expect(emailAction("email")).toBe("email");
    expect(emailAction("email_change")).toBe("email_change");
    for (const value of ["recovery", "invite", "magiclink", null, ["email"]]) expect(emailAction(value)).toBeNull();
  });
  it("rejects malformed transfer capabilities", () => {
    expect(validHandoff("a".repeat(64))).toBe(true);
    for (const value of [null, "a".repeat(63), "z".repeat(64), ["a".repeat(64)]])
      expect(validHandoff(value)).toBe(false);
    expect(casesDestination()).toBe("/cases?auth=success");
    expect(casesDestination(true)).toBe("/cases?auth=failed");
  });
});
