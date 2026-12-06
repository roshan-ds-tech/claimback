import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fake, resetFake } from "../helpers/fake-supabase";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => import("../helpers/fake-supabase"));
vi.mock("@/lib/supabase/server", () => ({ hasSupabase: () => false, supabaseServer: async () => ({}) }));

beforeEach(resetFake);
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("health checks", () => {
  it("is ready when the database and a private bucket answer, and reports failures", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://db.example.supabase.co");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-test-value-123");
    vi.resetModules();
    fake.results["cases.select"] = { data: null, error: null, count: 3 };
    fake.results["reason_examples.select"] = { data: null, error: null, count: 90 };
    const h = await import("@/lib/infra/health");
    expect(await h.isReady()).toBe(true);
    const rep = await h.healthReport();
    expect(rep.checks).toMatchObject({ database: "ok", classifier: "ok", storage: "ok" });

    vi.resetModules();
    fake.results["storage.getBucket"] = { data: { public: true }, error: null }; // a public bucket is a failure
    const h2 = await import("@/lib/infra/health");
    expect(await h2.isReady()).toBe(false);
    expect((await h2.healthReport()).status).toBe("degraded");
  });
});
