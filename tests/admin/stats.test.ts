import { beforeEach, describe, expect, it, vi } from "vitest";
import { fake, resetFake } from "../helpers/fake-supabase";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => import("../helpers/fake-supabase"));
beforeEach(resetFake);

const NOW = Date.parse("2026-12-06T06:30:00Z"); // noon in India
const daysAgo = (n: number, h = 0) => new Date(NOW - n * 86_400_000 - h * 3_600_000).toISOString();
const row = (id: string, o: Record<string, unknown>) => ({
  id,
  status: "done",
  verdict: "strong",
  reason_type: "non_disclosure",
  reason_confidence: 0.9,
  needs_check: false,
  language: "en",
  insurer: "Suraksha Health Insurance Co. Ltd",
  disputed_amount: 100_000,
  error: null,
  created_at: daysAgo(1),
  analysis_ms: 10_000,
  ...o,
});

describe("admin dashboard statistics", () => {
  it("summarises this period against the one before, without personal data", async () => {
    fake.results["cases.select"] = {
      data: [
        row("00000000-0000-4000-8000-000000000001", {}),
        row("00000000-0000-4000-8000-000000000002", {
          verdict: "worth",
          insurer: "SURAKSHA HEALTH INSURANCE CO",
          disputed_amount: "50000",
          analysis_ms: 20_000,
        }),
        row("00000000-0000-4000-8000-000000000003", {
          status: "error",
          verdict: null,
          error: "unreadable",
          language: "kn",
        }),
        row("00000000-0000-4000-8000-000000000004", { created_at: daysAgo(10) }), // previous 7-day period
      ],
      error: null,
    };
    fake.results["letters.select"] = {
      data: [{ case_id: "00000000-0000-4000-8000-000000000001", created_at: daysAgo(1) }],
      error: null,
    };
    fake.results["case_events.select"] = {
      data: [
        { case_id: "00000000-0000-4000-8000-000000000001", type: "sent_to_company", created_at: daysAgo(1) },
        { case_id: "00000000-0000-4000-8000-000000000001", type: "sent_to_irdai", created_at: daysAgo(0) },
      ],
      error: null,
    };
    fake.results["complaints.select"] = {
      data: [
        { level: "company", status: "sent" },
        { level: "company", status: "demo" },
      ],
      error: null,
    };
    fake.results["telemetry.select"] = {
      data: [
        {
          kind: "vital",
          name: "LCP",
          value: 2000,
          rating: "good",
          page: "/",
          message: null,
          device: "mobile",
          created_at: daysAgo(1),
        },
        {
          kind: "error",
          name: "TypeError",
          value: null,
          rating: null,
          page: "/check",
          message: "x is undefined",
          device: null,
          created_at: daysAgo(1),
        },
      ],
      error: null,
    };
    const { dashboardStats } = await import("@/lib/admin/stats");
    const s = await dashboardStats(7, NOW);

    expect(s.kpis.cases).toEqual({ value: 3, delta: 2 }); // 3 now vs 1 before
    expect(s.kpis.analysed.value).toBe(2);
    expect(s.kpis.successRate.value).toBeCloseTo(2 / 3);
    expect(s.kpis.disputed.value).toBe(150_000); // numeric strings are added as numbers
    expect(s.verdicts).toEqual({ strong: 1, worth: 1, valid: 0 });
    expect(s.insurers).toEqual([{ name: "Suraksha Health Insurance", n: 2, disputed: 150_000 }]); // one insurer, two spellings
    expect(s.errors).toEqual([{ key: "unreadable", n: 1 }]);
    expect(s.funnel.map((f) => f.n)).toEqual([3, 2, 1, 1, 1]);
    expect(s.complaints).toMatchObject({ total: 2, delivered: 1 });
    expect(s.series).toHaveLength(7);
    expect(s.series.reduce((n, d) => n + d.strong + d.worth + d.valid + d.other + d.errors, 0)).toBe(3);
    expect(s.monitoring.vitals.find((v) => v.name === "LCP")).toMatchObject({
      samples: 1,
      p75: 2000,
      good: 1,
      p75Mobile: 2000,
    });
    expect(s.monitoring.recentErrors).toEqual([{ page: "/check", message: "x is undefined", at: daysAgo(1) }]);
    expect(JSON.stringify(s.recent)).not.toContain("patient"); // no personal fields
  });

  it("reports a database failure instead of showing empty numbers", async () => {
    fake.results["cases.select"] = { data: null, error: { message: "timeout" } };
    const { dashboardStats } = await import("@/lib/admin/stats");
    await expect(dashboardStats(30, NOW)).rejects.toThrow("cases: timeout");
  });
});
