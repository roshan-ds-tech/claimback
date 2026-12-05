import { describe, expect, it, vi } from "vitest";
import { getSample, sampleView } from "@/lib/samples";

vi.mock("server-only", () => ({}));
let reply = "{}";
vi.mock("@google/genai", () => ({
  ThinkingLevel: { MINIMAL: "MINIMAL" },
  GoogleGenAI: class {
    models = {
      list: async () => ({ [Symbol.asyncIterator]: async function* () {} }),
      generateContent: async () => ({ text: reply, usageMetadata: {} }),
    };
    files = {};
  },
}));
vi.stubEnv("GEMINI_API_KEY", "test-key-123456");

const { askDocuments } = await import("@/lib/gemini");
const { ombudsmanFormPdf } = await import("@/lib/ombudsman-form");

const sources = [
  { id: "policy-p7", label: "Your policy, page 7", text: "4.3 Moratorium period: After completion of sixty continuous months of coverage, no claim shall be contestable on grounds of non-disclosure." },
  { id: "letter-p1", label: "Rejection letter, page 1", text: "The claim is repudiated under Clause 4.1 for non-disclosure of pre-existing disease." },
];

describe("ask about your policy", () => {
  it("keeps only quotes that really appear in the cited source", async () => {
    reply = JSON.stringify({
      found: true,
      answer: "After 5 years they can't reject for non-disclosure.",
      citations: [
        { source_id: "policy-p7", quote: "After completion of sixty continuous months of coverage, no claim shall be contestable" },
        { source_id: "policy-p7", quote: "The insurer will always pay every claim" }, // invented: dropped
        { source_id: "nope", quote: "anything" }, // unknown source: dropped
      ],
    });
    const out = await askDocuments({ question: "Can they reject me?", lang: "en", sources, verdict: "strong", findings: [] });
    expect(out.citations).toHaveLength(1);
    expect(out.citations[0].label).toBe("Your policy, page 7");
    expect(out.verified).toBe(true);
  });

  it("marks an answer unverified when none of its quotes match", async () => {
    reply = JSON.stringify({ found: true, answer: "Yes, it's covered.", citations: [{ source_id: "letter-p1", quote: "fully covered without limits" }] });
    const out = await askDocuments({ question: "Am I covered?", lang: "en", sources, verdict: "strong", findings: [] });
    expect(out.citations).toHaveLength(0);
    expect(out.verified).toBe(false);
  });
});

describe("ombudsman complaint form", () => {
  it("builds a PDF from the case and the complainant's details", async () => {
    const v = sampleView(getSample("strong")!, "en");
    const pdf = await ombudsmanFormPdf(v, { name: "Meera Rao", email: "meera@example.com", phone: "98450 00000", address: "12 MG Road, Bengaluru 560001" }, "bengaluru", "2026-11-25");
    expect(Buffer.from(pdf.slice(0, 5)).toString()).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(2000);
  });
});

describe("judges' test-kit reading cache", () => {
  it("matches only byte-identical official test-kit files", async () => {
    const { readFileSync } = await import("node:fs");
    const { cachedTestkitReading } = await import("@/lib/testkit-cache");
    const letter = readFileSync("public/test-kit/tc2-rejection-letter.pdf");
    const bill = readFileSync("public/test-kit/tc2-hospital-bill.pdf");
    expect(cachedTestkitReading([{ kind: "letter", data: letter }, { kind: "bill", data: bill }])?.id).toBe("tc2");
    // one changed byte → live reading
    const changed = Buffer.from(letter);
    changed[changed.length - 1] ^= 1;
    expect(cachedTestkitReading([{ kind: "letter", data: changed }])).toBeNull();
    // a file from another case mixed in → live reading
    const otherBill = readFileSync("public/test-kit/tc3-hospital-bill.pdf");
    expect(cachedTestkitReading([{ kind: "letter", data: letter }, { kind: "bill", data: otherBill }])).toBeNull();
    // no letter → never cached
    expect(cachedTestkitReading([{ kind: "bill", data: bill }])).toBeNull();
  });
});
