import { describe, expect, it } from "vitest";
import { complaintSubject, isDemoAddress, OMBUDSMAN_OFFICES, recipientFor, validEmail } from "@/lib/appeal/complaints";

const real = { grievance_email: "Grievance@StarHealth.in", insurer: "Star Health and Allied Insurance Co. Ltd" };
const demo = { grievance_email: "grievance@suraksha-demo.in", insurer: "Suraksha Health Insurance Co. (demo)" };

describe("complaint recipients", () => {
  it("sends company complaints only to the grievance address read from the insurer's letter", () => {
    expect(recipientFor("company", real)).toMatchObject({ to: "grievance@starhealth.in", demo: false });
    expect(recipientFor("company", { grievance_email: null, insurer: "X" })).toEqual({ error: "no_insurer_email" });
    expect(recipientFor("company", { grievance_email: "not an email", insurer: "X" })).toEqual({
      error: "no_insurer_email",
    });
  });

  it("uses fixed official addresses for IRDAI and the 17 Ombudsman offices", () => {
    expect(recipientFor("bima_bharosa", real)).toMatchObject({ to: "complaints@irdai.gov.in", demo: false });
    expect(recipientFor("ombudsman", real, "bengaluru")).toMatchObject({
      to: "bimalokpal.bengaluru@cioins.co.in",
      office: "bengaluru",
    });
    expect(recipientFor("ombudsman", real, "atlantis")).toEqual({ error: "bad_office" });
    expect(OMBUDSMAN_OFFICES).toHaveLength(17);
    expect(new Set(OMBUDSMAN_OFFICES.map((o) => o.id)).size).toBe(17);
  });

  it("never really emails anyone about the demo insurer, at any level", () => {
    expect(recipientFor("company", demo)).toMatchObject({ demo: true });
    expect(recipientFor("bima_bharosa", demo)).toMatchObject({ demo: true });
    expect(recipientFor("ombudsman", demo, "delhi")).toMatchObject({ demo: true });
    expect(isDemoAddress("someone@example.com")).toBe(true);
    expect(isDemoAddress("grievance@starhealth.in")).toBe(false);
  });

  it("validates emails and builds a subject with the claim and policy numbers", () => {
    expect(validEmail("a.b@c.co.in")).toBe(true);
    expect(validEmail("a@b")).toBe(false);
    expect(validEmail("x@y.com>, z@w.com")).toBe(false);
    expect(complaintSubject("company", { claim_number: "CL/1", policy_number: "P-9", insurer: "Star" })).toBe(
      "Grievance: request to review claim rejection (Claim No. CL/1, Policy No. P-9)",
    );
  });
});
