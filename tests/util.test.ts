import { describe, expect, it } from "vitest";
import { addMonths, fmtDate, inr, parseRupees } from "@/lib/format";
import { maskDeep, maskText } from "@/lib/mask";
import { templateLetter } from "@/lib/letters";
import { runRules } from "@/lib/rules";
import { blank } from "./fixtures";

describe("Indian rupee formatting", () => {
  it("groups in lakhs and crores", () => {
    expect(inr(185000)).toBe("₹1,85,000");
    expect(inr(4500000)).toBe("₹45,00,000");
    expect(inr(1510000)).toBe("₹15,10,000");
    expect(inr(0)).toBe("₹0");
    expect(inr(null)).toBe("—");
  });
  it("parses typed amounts", () => {
    expect(parseRupees("2,10,000")).toBe(210000);
    expect(parseRupees("₹ 45000")).toBe(45000);
    expect(parseRupees("")).toBeNull();
    expect(parseRupees("abc")).toBeNull();
  });
  it("formats dates", () => {
    expect(fmtDate("2026-12-05")).toBe("5 Dec 2026");
    expect(addMonths("2026-03-31", 1)).toBe("2026-04-30");
  });
});

describe("Aadhaar and phone masking", () => {
  it("hides the first 8 digits of an Aadhaar number", () => {
    expect(maskText("Aadhaar: 1234 5678 4821")).toBe("Aadhaar: XXXX XXXX 4821");
    expect(maskText("UID 123456784821 on file")).toBe("UID XXXX XXXX 4821 on file");
  });
  it("hides mobile numbers", () => {
    expect(maskText("Phone: +91 98450 12345")).toBe("Phone: XXXXXXXX45");
    expect(maskText("call 9845012345 now")).toBe("call XXXXXXXX45 now");
  });
  it("keeps public helplines", () => {
    expect(maskText("Call 155255 or 1800 4254 732")).toBe("Call 155255 or 1800 4254 732");
  });
  it("hides personal emails but keeps the grievance contact", () => {
    expect(maskText("meera@gmail.com, grievance@suraksha-demo.in", ["grievance@suraksha-demo.in"])).toBe("[email hidden], grievance@suraksha-demo.in");
  });
  it("masks deep objects", () => {
    expect(maskDeep({ a: ["1234-5678-9012"], b: 3 })).toEqual({ a: ["XXXX XXXX 9012"], b: 3 });
  });
});

describe("template letter fallback", () => {
  const x = blank({ continuous_cover_months: 79, policy_first_start_date: "2020-03-12", diagnosis_from_hospital: "Acute appendicitis", illness_cited: "diabetes", diagnosis_relation: "unrelated" });
  const findings = runRules({ x, reasonType: "non_disclosure", classifierAgrees: true, clauses: [] });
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
    const body = templateLetter({ level: "company", lang: "en", verdict: "worth", facts: { ...facts, claim_number: null, rejection_date: null }, findings });
    expect(body).toContain("[claim number]");
    expect(body).toContain("[date of their letter]");
  });
  it("writes Kannada and Hindi letters", () => {
    expect(templateLetter({ level: "company", lang: "kn", verdict: "strong", facts, findings })).toContain("ಮಾನ್ಯರೇ");
    expect(templateLetter({ level: "ombudsman", lang: "hi", verdict: "strong", facts, findings })).toContain("बीमा लोकपाल");
  });
  it("writes the next-level letters", () => {
    const b = templateLetter({ level: "bima_bharosa", lang: "en", verdict: "strong", facts: { ...facts, sent_on: "2026-12-05" }, findings });
    expect(b).toContain("Bima Bharosa");
    expect(b).toContain("I appealed to the insurer on 5 Dec 2026");
  });
});
