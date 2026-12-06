import { describe, expect, it, vi } from "vitest";
import { getSample, sampleView } from "@/lib/fixtures/samples";

vi.mock("server-only", () => ({}));

const { ombudsmanFormPdf } = await import("@/lib/appeal/ombudsman-form");

describe("ombudsman complaint form", () => {
  it("builds a PDF from the case and the complainant's details", async () => {
    const v = sampleView(getSample("strong")!, "en");
    const pdf = await ombudsmanFormPdf(
      v,
      { name: "Meera Rao", email: "meera@example.com", phone: "98450 00000", address: "12 MG Road, Bengaluru 560001" },
      "bengaluru",
      "2026-11-25",
    );
    expect(Buffer.from(pdf.slice(0, 5)).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(2000);
  });
});
