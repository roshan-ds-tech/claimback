import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

describe("case row to view", () => {
  it("orders findings, converts numeric strings, picks the current letter and sorts events", async () => {
    const { rowToView } = await import("@/lib/view/case-view");
    const f = (key: string, position: number) =>
      ({
        rule: "R1",
        strength: "strong",
        key,
        title: "t",
        explanation: "e",
        quote: null,
        source_doc: null,
        page: null,
        position,
      }) as never;
    const v = rowToView({
      id: "c1",
      is_sample: null,
      slug: null,
      status: "done",
      language: "kn",
      verdict: "strong",
      insurer: "X",
      patient: null,
      policy_number: null,
      claim_number: null,
      treatment: null,
      claimed_amount: "185000",
      approved_amount: 0,
      disputed_amount: null,
      rejection_date: null,
      grievance_email: null,
      reason_type: "non_disclosure",
      reason_confidence: 0.9,
      needs_check: null,
      explanation: null,
      files: null,
      docs: null,
      created_at: "2026-12-01T00:00:00Z",
      error: null,
      findings: [f("second", 1), f("first", 0)],
      letters: [
        { level: "company", language: "en", body: "old en", created_at: "2026-12-01T00:00:00Z" },
        { level: "company", language: "kn", body: "kn", created_at: "2026-12-01T00:00:00Z" },
        { level: "bima_bharosa", language: "en", body: "newest", created_at: "2026-12-03T00:00:00Z" },
      ],
      case_events: [
        { type: "reply_received", happened_on: "2026-12-05" },
        { type: "sent_to_company", happened_on: "2026-12-02" },
      ],
      complaints: null,
    });
    expect(v.findings.map((x) => x.key)).toEqual(["first", "second"]);
    expect([v.claimed_amount, v.approved_amount, v.disputed_amount]).toEqual([185000, 0, null]);
    expect(v.letter?.body).toBe("kn"); // the case's language, to the insurer
    expect(v.events.map((e) => e.type)).toEqual(["sent_to_company", "reply_received"]);
    expect([v.is_sample, v.needs_check, v.files, v.docs]).toEqual([false, false, [], []]);
  });
});
