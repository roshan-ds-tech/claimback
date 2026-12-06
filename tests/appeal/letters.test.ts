import { describe, expect, it } from "vitest";

import { templateLetter } from "@/lib/appeal/letters";
import { runRules } from "@/lib/engine/rules";
import { blank } from "../helpers/fixtures";

describe("template letter fallback", () => {
  const x = blank({
    continuous_cover_months: 79,
    policy_first_start_date: "2020-03-12",
    diagnosis_from_hospital: "Acute appendicitis",
    illness_cited: "diabetes",
    diagnosis_relation: "unrelated",
  });
  const findings = runRules({ facts: x, reasonType: "non_disclosure", classifierAgrees: true, clauses: [] });
  const facts = {
    insurer: x.insurer,
    grievance_email: "grievance@suraksha-demo.in",
    policy_number: x.policy_number,
    claim_number: x.claim_number,
    patient: x.patient_name,
    treatment: "appendicitis surgery",
    rejection_date: x.rejection_letter_date,
    claimed_amount: 185000,
    approved_amount: 0,
  };
  it("names the claim, dates, amounts and the engine's points", () => {
    const body = templateLetter({ level: "company", lang: "en", verdict: "strong", facts, findings });
    expect(body).toContain("To the Grievance Officer,");
    expect(body).toContain("SHI/CL/2026/04812");
    expect(body).toContain("21 Nov 2026");
    expect(body).toContain("₹1,85,000");
    expect(body).toContain("6 years");
    expect(body).toContain("Please reply within 14 days.");
    expect(body).toContain("- Rejection letter");
  });
  it("uses placeholders when facts are missing", () => {
    const body = templateLetter({
      level: "company",
      lang: "en",
      verdict: "worth",
      facts: { ...facts, claim_number: null, rejection_date: null },
      findings,
    });
    expect(body).toContain("[claim number]");
    expect(body).toContain("[date of their letter]");
  });
  it("writes Kannada and Hindi letters", () => {
    expect(templateLetter({ level: "company", lang: "kn", verdict: "strong", facts, findings })).toContain("ಮಾನ್ಯರೇ");
    expect(templateLetter({ level: "ombudsman", lang: "hi", verdict: "strong", facts, findings })).toContain(
      "बीमा लोकपाल",
    );
  });
  it("writes the next-level letters", () => {
    const b = templateLetter({
      level: "bima_bharosa",
      lang: "en",
      verdict: "strong",
      facts: { ...facts, sent_on: "2026-12-05" },
      findings,
    });
    expect(b).toContain("Bima Bharosa");
    expect(b).toContain("I appealed to the insurer on 5 Dec 2026");
  });
});
