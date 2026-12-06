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
    fake.results["complaints.select"] = {
      data: [
        row("a"),
        row("b", { cases: { insurer: "X", claim_number: null, case_events: [{ type: "reply_received" }] } }), // they replied
        row("c", { reply_to: "meera@example.com" }), // demo address: never emailed
      ],
      error: null,
    };
    vi.resetModules();
    const { sendEscalationReminders } = await import("@/lib/appeal/reminders");
    const out = await sendEscalationReminders(Date.parse("2026-12-06T00:00:00Z"));
    expect(out).toEqual({ checked: 3, sent: 1 });
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toEqual(["meera.rao@gmail.com"]);
    expect(sent[0].subject).toContain("Suraksha Health");
    // All three are marked, so nobody is reminded twice.
    expect(fake.calls.filter((c) => c.table === "complaints" && c.op === "update")).toHaveLength(3);
    // Only complaints at least 14 days old are fetched.
    const lte = fake.calls.find((c) => c.op === "lte");
    expect(lte?.args[1]).toBe("2026-11-22T00:00:00.000Z");
  });

  it("does nothing when email is off", async () => {
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("RESEND_API_KEY", "");
    const { sendEscalationReminders } = await import("@/lib/appeal/reminders");
    expect(await sendEscalationReminders()).toEqual({ checked: 0, sent: 0 });
    expect(fake.calls).toHaveLength(0);
  });
});
