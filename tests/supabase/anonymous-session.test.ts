import { beforeEach, afterEach, expect, it, vi } from "vitest";
const { getSession, signInAnonymously } = vi.hoisted(() => ({ getSession: vi.fn(), signInAnonymously: vi.fn() }));
vi.mock("@supabase/ssr", () => ({ createBrowserClient: () => ({ auth: { getSession, signInAnonymously } }) }));
beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "public-test-only");
});
afterEach(() => vi.unstubAllEnvs());
it("shares one session between simultaneous page initialization and upload", async () => {
  getSession.mockResolvedValue({ data: { session: null }, error: null });
  signInAnonymously.mockResolvedValue({ data: { user: { id: "same-owner" } }, error: null });
  const { ensureAnonSession } = await import("@/lib/supabase/browser");
  expect(await Promise.all([ensureAnonSession(), ensureAnonSession(), ensureAnonSession()])).toEqual([
    "same-owner",
    "same-owner",
    "same-owner",
  ]);
  expect(signInAnonymously).toHaveBeenCalledOnce();
});
it("keeps the verified account as owner of subsequent cases", async () => {
  getSession.mockResolvedValue({ data: { session: { user: { id: "email-owner" } } }, error: null });
  const { ensureAnonSession } = await import("@/lib/supabase/browser");
  expect(await ensureAnonSession()).toBe("email-owner");
  expect(signInAnonymously).not.toHaveBeenCalled();
});
it("does not replace a session when refreshing it fails", async () => {
  getSession.mockResolvedValue({ data: { session: null }, error: new Error("offline") });
  const { ensureAnonSession } = await import("@/lib/supabase/browser");
  expect(await ensureAnonSession()).toBeNull();
  expect(signInAnonymously).not.toHaveBeenCalled();
});
