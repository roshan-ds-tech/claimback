import { describe, expect, it } from "vitest";

import { latinSafe, letterPdf } from "@/lib/appeal/pdf";

describe("letter PDF", () => {
  it("makes the text safe for standard PDF fonts", () => {
    expect(latinSafe("Claim of ₹1,85,000 — “denied”…")).toBe('Claim of Rs 1,85,000 - "denied"...');
  });
  it("builds a real PDF", async () => {
    const pdf = await letterPdf("To the Grievance Officer,\n\n" + "Long line ".repeat(400));
    expect(Buffer.from(pdf.slice(0, 5)).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(1000);
  });
});
