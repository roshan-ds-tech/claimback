import { describe, expect, it } from "vitest";
import { SAMPLES, sampleView } from "@/lib/fixtures/samples";

describe("sample cases (verdicts come from the engine)", () => {
  it("case 1 → strong, case 2 → worth, case 3 → valid", () => {
    expect(SAMPLES.map((s) => sampleView(s, "en").verdict)).toEqual(["strong", "worth", "valid"]);
  });
  it("every reason quotes a page that exists in the sample document", () => {
    for (const s of SAMPLES) {
      const v = sampleView(s, "en");
      for (const f of v.findings.filter((f) => f.quote)) {
        const doc = v.docs.find((d) => d.kind === f.source_doc)!;
        const page = doc.pages.find((p) => p.page === f.page)!;
        expect(page.text).toContain(f.quote!);
      }
    }
  });
  it("renders in Kannada and Hindi without Gemini", () => {
    const kn = sampleView(SAMPLES[0], "kn");
    expect(kn.explanation?.reasons[0].title).toMatch(/[ಀ-೿]/);
    expect(sampleView(SAMPLES[1], "hi").letter?.body).toContain("महोदय");
  });
});
