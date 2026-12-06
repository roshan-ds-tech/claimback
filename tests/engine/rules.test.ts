import { describe, expect, it } from "vitest";
import { coverMonths, disputedAmount, runRules, verdictFrom } from "@/lib/engine/rules";
import { plan } from "@/lib/engine/deadlines";
import type { ClauseMatch, Finding, ReasonType } from "@/lib/types";
import { blank } from "../helpers/fixtures";

const run = (
  x: ReturnType<typeof blank>,
  reasonType: ReasonType,
  clauses: ClauseMatch[] = [],
  classifierAgrees = true,
) => runRules({ facts: x, reasonType, classifierAgrees, clauses, today: "2026-12-05" });
const keys = (fs: Finding[]) => fs.map((f) => `${f.rule}:${f.key}:${f.strength}`);

describe("R1 · 5-year protection", () => {
  it("fires strong after 60 months of cover with no fraud alleged", () => {
    const fs = run(blank({ continuous_cover_months: 79 }), "non_disclosure");
    expect(keys(fs)).toContain("R1:five_year:strong");
    expect(keys(fs)).toContain("R1:no_fraud:strong");
    expect(fs[fs.length - 1].key).toBe("no_fraud");
    expect(fs.find((f) => f.key === "five_year")?.params).toEqual({ years: 6 });
  });
  it("computes months from the start date when cover months are missing", () => {
    const x = blank({ policy_first_start_date: "2020-03-12" });
    expect(coverMonths(x)).toBe(79);
    expect(keys(run(x, "non_disclosure"))).toContain("R1:five_year:strong");
  });
  it("does not fire at 59 months", () => {
    const fs = run(blank({ continuous_cover_months: 59 }), "non_disclosure");
    expect(fs.some((f) => f.rule === "R1")).toBe(false);
  });
  it("fires at exactly 60 months", () => {
    expect(keys(run(blank({ continuous_cover_months: 60 }), "non_disclosure"))).toContain("R1:five_year:strong");
  });
  it("drops to check when fraud is alleged", () => {
    const fs = run(blank({ continuous_cover_months: 80, fraud_alleged: true }), "non_disclosure");
    expect(keys(fs)).toContain("R1:five_year_fraud:check");
    expect(fs.some((f) => f.strength === "strong")).toBe(false);
  });
});

describe("R2 · old-illness waiting cap", () => {
  it("is strong once cover reaches the policy's PED period", () => {
    const fs = run(blank({ continuous_cover_months: 25, ped_waiting_months_in_policy: 24 }), "ped_waiting");
    expect(keys(fs)).toContain("R2:ped_cap:strong");
  });
  it("caps the PED period at 36 months even if the policy says 48", () => {
    const fs = run(blank({ continuous_cover_months: 37, ped_waiting_months_in_policy: 48 }), "ped_waiting");
    expect(fs.find((f) => f.key === "ped_cap")?.params).toEqual({ months: 37, period: 36 });
  });
  it("does not fire while the waiting period is still running", () => {
    const fs = run(blank({ continuous_cover_months: 20, ped_waiting_months_in_policy: 24 }), "ped_waiting");
    expect(fs.some((f) => f.rule === "R2")).toBe(false);
  });
});

describe("R3 · accident vs initial waiting", () => {
  it("is strong when the policy exempts accidents", () => {
    const fs = run(
      blank({ cause_from_hospital: "accident", accidents_exempt_from_initial_waiting: true }),
      "initial_waiting",
    );
    expect(keys(fs)).toContain("R3:accident_waiting:strong");
  });
  it("is check when the policy wording is unknown", () => {
    const fs = run(blank({ cause_from_hospital: "accident" }), "initial_waiting");
    expect(keys(fs)).toContain("R3:accident_waiting:check");
  });
  it("does not fire for an illness", () => {
    expect(run(blank({ cause_from_hospital: "illness" }), "initial_waiting").some((f) => f.rule === "R3")).toBe(false);
  });
});

describe("R4 · unrelated illness", () => {
  it("is strong when the diagnosis is unrelated to the cited illness", () => {
    const fs = run(
      blank({
        diagnosis_from_hospital: "Acute appendicitis",
        illness_cited: "diabetes",
        diagnosis_relation: "unrelated",
        continuous_cover_months: 12,
      }),
      "non_disclosure",
    );
    expect(keys(fs)).toContain("R4:unrelated_illness:strong");
  });
  it("is check when the relation is unclear", () => {
    const fs = run(
      blank({ diagnosis_from_hospital: "Kidney stones", illness_cited: "diabetes", diagnosis_relation: "unclear" }),
      "ped_waiting",
    );
    expect(keys(fs)).toContain("R4:relation_unclear:check");
  });
  it("does not fire when related", () => {
    const fs = run(
      blank({ diagnosis_from_hospital: "Diabetic foot", illness_cited: "diabetes", diagnosis_relation: "related" }),
      "ped_waiting",
    );
    expect(fs.some((f) => f.rule === "R4")).toBe(false);
  });
});

describe("R5 · room-rent cut on everything", () => {
  const clause: ClauseMatch = {
    ref: "3.4",
    page: 12,
    text: "Proportionate deduction shall not apply to pharmacy, implants and consumables.",
    similarity: 0.82,
  };
  it("stays check and quotes the matching clause", () => {
    const fs = run(
      blank({
        cut_applied_to_whole_bill: true,
        decision: "partial_cut",
        approved_amount: 165000,
        claimed_amount: 210000,
      }),
      "room_rent_proportionate",
      [clause],
    );
    const r5 = fs.find((f) => f.rule === "R5")!;
    expect(r5.strength).toBe("check");
    expect(r5.quote).toBe(clause.text);
    expect(r5.page).toBe(12);
  });
  it("does not fire when only room charges were cut", () => {
    expect(
      run(blank({ cut_applied_to_whole_bill: false }), "room_rent_proportionate").some((f) => f.rule === "R5"),
    ).toBe(false);
  });
});

describe("R5 · room limit", () => {
  it("flags a lower limit than the schedule allows", () => {
    const fs = run(blank({ room_rent_limit_per_day: 5000, room_rent_limit_applied: 4000 }), "room_rent_proportionate");
    expect(keys(fs)).toContain("R5:room_cap_higher:check");
  });
});

describe("R6 · missing papers", () => {
  it("is check", () => {
    expect(keys(run(blank(), "missing_documents"))).toContain("R6:missing_docs:check");
  });
});

describe("R7 · vague reason", () => {
  it("fires when no clause is cited", () => {
    const x = blank({ stated_reasons: [{ reason_type: "other", their_words: "not admissible", clause_cited: null }] });
    expect(keys(run(x, "other"))).toContain("R7:vague_reason:check");
  });
  it("fires 'unclear' when our classifier and Gemini disagree", () => {
    const fs = run(blank({ continuous_cover_months: 12 }), "non_disclosure", [], false);
    expect(keys(fs)).toContain("R7:unclear_reason:check");
  });
});

describe("R8 · clear exclusion", () => {
  const ex: ClauseMatch = {
    ref: "4.2",
    page: 9,
    text: "Cosmetic or aesthetic treatment of any description is excluded.",
    similarity: 0.9,
  };
  it("is valid when the quoted exclusion matches the diagnosis", () => {
    const fs = run(blank({ exclusion_matches_diagnosis: true }), "exclusion", [ex]);
    expect(keys(fs)).toEqual(["R8:clear_exclusion:valid"]);
  });
  it("is check when it does not match", () => {
    expect(keys(run(blank({ exclusion_matches_diagnosis: false }), "exclusion", [ex]))).toContain(
      "R8:exclusion_mismatch:check",
    );
  });
});

describe("verdict", () => {
  const mk = (s: Finding["strength"]): Finding => ({
    rule: "R0",
    strength: s,
    key: s,
    title: "",
    explanation: "",
    quote: null,
    source_doc: null,
    page: null,
  });
  it("any strong → strong", () => expect(verdictFrom([mk("check"), mk("strong"), mk("valid")])).toBe("strong"));
  it("check without strong → worth", () => expect(verdictFrom([mk("valid"), mk("check")])).toBe("worth"));
  it("only valid → valid", () => expect(verdictFrom([mk("valid")])).toBe("valid"));
  it("no rule against the insurer → a valid finding", () => {
    const fs = run(blank({ continuous_cover_months: 20, ped_waiting_months_in_policy: 24 }), "ped_waiting");
    expect(verdictFrom(fs)).toBe("valid");
    expect(fs[0].key).toBe("policy_supports");
  });
  it("sorts strong findings first", () => {
    const fs = run(
      blank({
        continuous_cover_months: 79,
        stated_reasons: [{ reason_type: "non_disclosure", their_words: "x", clause_cited: null }],
      }),
      "non_disclosure",
    );
    expect(fs[0].strength).toBe("strong");
    expect(fs[fs.length - 1].strength).toBe("check");
  });
});

describe("D1 · deadlines", () => {
  it("before sending: send now, consumer deadline 2 years from the rejection", () => {
    const p = plan({ rejectionDate: "2026-11-21", events: [], disputed: 185000, today: "2026-12-05" });
    expect(p.stage).toBe("not_sent");
    expect(p.next.kind).toBe("send_now");
    expect(p.consumerFileBy).toBe("2028-11-21");
  });
  it("after sending: insurer reply due in 14 days", () => {
    const p = plan({
      rejectionDate: "2026-11-21",
      events: [{ type: "sent_to_company", happened_on: "2026-12-05" }],
      disputed: 185000,
      today: "2026-12-05",
    });
    expect(p.stage).toBe("waiting_company");
    expect(p.companyReplyBy).toBe("2026-12-19");
    expect(p.next).toEqual({ kind: "company_reply", date: "2026-12-19", daysLeft: 14 });
    expect(p.ombudsmanOpensOn).toBe("2027-01-05");
    expect(p.ombudsmanFileBy).toBe("2028-01-05");
  });
  it("after their reply: Ombudsman within 1 year of the reply", () => {
    const p = plan({
      rejectionDate: "2026-11-21",
      events: [
        { type: "sent_to_company", happened_on: "2026-12-05" },
        { type: "reply_received", happened_on: "2026-12-15" },
      ],
      disputed: 185000,
      today: "2026-12-16",
    });
    expect(p.stage).toBe("company_replied");
    expect(p.level).toBe("bima_bharosa");
    expect(p.ombudsmanOpensOn).toBe("2026-12-15");
    expect(p.ombudsmanFileBy).toBe("2027-12-15");
  });
  it("no reply after 14 days moves the case on", () => {
    const p = plan({
      rejectionDate: "2026-11-21",
      events: [{ type: "sent_to_company", happened_on: "2026-12-01" }],
      disputed: 1000,
      today: "2026-12-20",
    });
    expect(p.stage).toBe("company_replied");
  });
  it("handles month ends (31 Jan + 1 month = 28 Feb)", () => {
    const p = plan({
      rejectionDate: null,
      events: [{ type: "sent_to_company", happened_on: "2027-01-31" }],
      disputed: 1,
      today: "2027-01-31",
    });
    expect(p.ombudsmanOpensOn).toBe("2027-02-28");
  });
});

describe("D2 · where to go", () => {
  it("Ombudsman is available up to ₹50 lakh", () => {
    expect(plan({ rejectionDate: null, events: [], disputed: 50_00_000 }).ombudsmanAvailable).toBe(true);
  });
  it("above ₹50 lakh, Ombudsman is not shown", () => {
    const p = plan({
      rejectionDate: null,
      events: [{ type: "sent_to_company", happened_on: "2026-12-01" }],
      disputed: 50_00_001,
      today: "2026-12-02",
    });
    expect(p.ombudsmanAvailable).toBe(false);
    expect(p.ombudsmanFileBy).toBeNull();
  });
  it("disputed amount", () => {
    expect(disputedAmount(210000, 165000)).toBe(45000);
    expect(disputedAmount(95000, null)).toBe(95000);
    expect(disputedAmount(null, 0)).toBeNull();
  });
});
