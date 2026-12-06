import { describe, expect, it } from "vitest";
import {
  docsChecklistKeys,
  fileLevelFromSearch,
  isLevel,
  letterFileName,
  mailtoLink,
  money,
  needsBrowserPrint,
  parseStoredEvents,
  recipientEmail,
} from "@/lib/view/case-ui";
import { LINKS } from "@/lib/content/links";
import type { Finding } from "@/lib/types";

describe("result page helpers", () => {
  it("reads the complaint level from a reminder link, ignoring anything else", () => {
    expect(fileLevelFromSearch("?file=bima_bharosa")).toBe("bima_bharosa");
    expect(fileLevelFromSearch("?x=1&file=ombudsman")).toBe("ombudsman");
    expect(fileLevelFromSearch("?file=court")).toBeNull();
    expect(fileLevelFromSearch("")).toBeNull();
    expect(isLevel("company")).toBe(true);
    expect(isLevel(3)).toBe(false);
  });

  it("accepts only well-formed saved tracker events", () => {
    expect(parseStoredEvents(null)).toBeNull();
    expect(parseStoredEvents("not json")).toBeNull();
    expect(parseStoredEvents("[]")).toBeNull();
    expect(parseStoredEvents('[{"type":1}]')).toBeNull();
    expect(parseStoredEvents('[{"type":"sent_to_company","happened_on":"2026-12-01"}]')).toEqual([
      { type: "sent_to_company", happened_on: "2026-12-01" },
    ]);
  });

  it("works out the receipt: cut defaults to claimed minus paid, and never goes negative", () => {
    expect(money({ claimed_amount: 200000, approved_amount: 50000, disputed_amount: null })).toEqual({
      claimed: 200000,
      paid: 50000,
      cut: 150000,
      paidPct: 25,
    });
    expect(money({ claimed_amount: 100, approved_amount: 120, disputed_amount: null }).cut).toBe(0);
    expect(money({ claimed_amount: 100, approved_amount: 0, disputed_amount: 80 }).cut).toBe(80);
    expect(money({ claimed_amount: null, approved_amount: null, disputed_amount: null }).paidPct).toBe(0);
  });

  it("asks for renewal proof only for the 5-year rule, and a doctor's note only when it helps", () => {
    const f = (key: string) => [{ key } as Finding];
    expect(docsChecklistKeys({ findings: f("five_year"), reason_type: "non_disclosure" }, "strong")).toEqual([
      "letter",
      "policy",
      "renewals",
      "discharge",
      "bill",
      "id",
    ]);
    expect(docsChecklistKeys({ findings: [], reason_type: "not_medically_necessary" }, "worth")).toContain("doctor");
    expect(docsChecklistKeys({ findings: [], reason_type: "exclusion" }, "valid")).toContain("doctor");
    expect(docsChecklistKeys({ findings: [], reason_type: "exclusion" }, "strong")).not.toContain("doctor");
  });

  it("emails the right office at each level", () => {
    expect(recipientEmail("company", "gro@insurer.test")).toBe("gro@insurer.test");
    expect(recipientEmail("bima_bharosa", "gro@insurer.test")).toBe(LINKS.bimaBharosa.email);
    expect(recipientEmail("ombudsman", "gro@insurer.test")).toBeNull();
    const m = mailtoLink("company", "gro@insurer.test", "CL/1", "Dear Sir & Madam");
    expect(m).toBe("mailto:gro@insurer.test?subject=Appeal%3A%20claim%20CL%2F1&body=Dear%20Sir%20%26%20Madam");
    expect(mailtoLink("ombudsman", null, null, "x")).toBe("mailto:?subject=Appeal%3A%20claim&body=x");
  });

  it("prints Kannada and Hindi letters in the browser, and makes PDFs for English ones", () => {
    expect(needsBrowserPrint("Dear Sir, I claim ₹1,85,000 — thank you.")).toBe(false);
    expect(needsBrowserPrint("ಮಾನ್ಯರೇ")).toBe(true);
    expect(needsBrowserPrint("महोदय")).toBe(true);
    expect(letterFileName("SHI/CL/2026/05871")).toBe("claimback-letter-SHI-CL-2026-05871.pdf");
    expect(letterFileName(null)).toBe("claimback-letter-appeal.pdf");
  });
});
