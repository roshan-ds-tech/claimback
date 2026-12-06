/**
 * Gemini wrapper: model fallback on quota, retry without "thinking" when a model rejects it, retries on 5xx,
 * and the checks applied to what Gemini returns (dates, amounts, reason types, reasons tied to findings).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Finding } from "@/lib/types";

vi.mock("server-only", () => ({}));

type Req = { model: string; config: { abortSignal: AbortSignal; thinkingConfig?: unknown } };
const seen: Req[] = [];
/** Each call takes the next step: an error status to throw, or a JSON reply. */
let script: ({ status: number } | { text: string } | "wait-for-abort")[] = [];

vi.mock("@google/genai", () => ({
  ThinkingLevel: { MINIMAL: "MINIMAL" },
  GoogleGenAI: class {
    models = {
      list: async () => ({ [Symbol.asyncIterator]: async function* () {} }),
      generateContent: async (req: Req) => {
        seen.push(req);
        const step = script.shift() ?? { status: 500 };
        if (step === "wait-for-abort")
          return new Promise<never>((_, reject) =>
            req.config.abortSignal.addEventListener("abort", () => reject(req.config.abortSignal.reason), {
              once: true,
            }),
          );
        if ("status" in step) throw Object.assign(new Error(`status ${step.status}`), { status: step.status });
        return { text: step.text, usageMetadata: {} };
      },
    };
    files = {};
  },
}));
vi.stubEnv("GEMINI_API_KEY", "test-key-123456");
vi.stubEnv("GEMINI_MODEL", "gemini-3-flash-preview");

const { extractDocuments, explainAndWrite, withTimeout } = await import("@/lib/gemini");

const letter = [
  { kind: "letter" as const, mimeType: "application/pdf", name: "letter.pdf", data: Buffer.from("%PDF-1.7") },
];
const extractReply = (extra: Record<string, unknown> = {}) =>
  JSON.stringify({
    readable: true,
    page_texts: [{ doc: "letter", page: 1, text: "Claim repudiated." }],
    letter_reason_text: "Non-disclosure of diabetes",
    stated_reasons: [{ reason_type: "non_disclosure", their_words: "non-disclosure" }],
    ...extra,
  });

const finding = (key: string): Finding =>
  ({
    key,
    rule: "R1",
    strength: "strong",
    title: "t",
    explanation: "e",
    quote: null,
    source_doc: null,
    page: null,
  }) as unknown as Finding;
const explainReply = (reasonKeys: string[]) =>
  JSON.stringify({
    sentence: "They rejected ₹1,85,000.",
    meaning: "One. Two.",
    reasons: reasonKeys.map((key) => ({ key, title: "t", body: "b" })),
    terms: [],
    letter: "Dear Grievance Officer, ".repeat(3),
  });

beforeEach(() => {
  seen.length = 0;
  script = [];
});

describe("Gemini calls: fallbacks and retries", () => {
  it("moves to the next model at once when one model's quota is used up (429)", async () => {
    script = [{ status: 429 }, { text: extractReply() }];
    await extractDocuments(letter);
    expect(seen.map((s) => s.model)).toEqual(["gemini-3-flash-preview", "gemini-2.5-flash"]);
  });

  it("retries the same model without the thinking setting when it rejects it (400)", async () => {
    script = [{ status: 400 }, { text: extractReply() }];
    await extractDocuments(letter);
    expect(seen).toHaveLength(2);
    expect(seen[0].model).toBe(seen[1].model);
    expect(seen[0].config.thinkingConfig).toBeDefined();
    expect(seen[1].config.thinkingConfig).toBeUndefined();
  });

  it("retries the same model after a server error (503)", async () => {
    script = [{ status: 503 }, { text: extractReply() }];
    await extractDocuments(letter);
    expect(seen.map((s) => s.model)).toEqual(["gemini-3-flash-preview", "gemini-3-flash-preview"]);
  });

  it("gives up at once on a permission error (403), without trying other models", async () => {
    script = [{ status: 403 }];
    await expect(extractDocuments(letter)).rejects.toMatchObject({ status: 403 });
    expect(seen).toHaveLength(1);
  });

  it("withTimeout stops waiting after the budget", async () => {
    await expect(withTimeout(new Promise(() => {}), 10)).rejects.toThrow("timeout");
    await expect(withTimeout(Promise.resolve(7), 10)).resolves.toBe(7);
  });
});

describe("checks on what Gemini returns", () => {
  it("keeps only valid dates, whole-rupee amounts and known reason types", async () => {
    script = [
      {
        text: extractReply({
          admission_date: "2026-11-03",
          discharge_date: "05/11/2026", // not ISO: dropped
          claimed_amount: 185000.6,
          approved_amount: "zero", // not a number: dropped
          stated_reasons: [
            { reason_type: "non_disclosure", their_words: "non-disclosure" },
            { reason_type: "astrology", their_words: "bad stars" }, // not a reason we know: dropped
          ],
          fraud_alleged: "yes", // only a real true counts
          policy_text_chunks: [
            { ref: "4.3", page: 7, text: "  Moratorium period  " },
            { ref: "x", page: 1, text: "   " },
          ],
        }),
      },
    ];
    const { extracted, readable } = await extractDocuments(letter);
    expect(readable).toBe(true);
    expect(extracted.admission_date).toBe("2026-11-03");
    expect(extracted.discharge_date).toBeNull();
    expect(extracted.claimed_amount).toBe(185001);
    expect(extracted.approved_amount).toBeNull();
    expect(extracted.stated_reasons.map((r) => r.reason_type)).toEqual(["non_disclosure"]);
    expect(extracted.fraud_alleged).toBe(false);
    expect(extracted.policy_text_chunks).toEqual([{ ref: "4.3", page: 7, text: "Moratorium period" }]);
  });

  it("marks a document unreadable when no rejection reason could be read", async () => {
    script = [{ text: JSON.stringify({ readable: true, page_texts: [] }) }];
    expect((await extractDocuments(letter)).readable).toBe(false);
  });

  it("drops any explanation reason that the rules engine did not find", async () => {
    script = [{ text: explainReply(["R1:moratorium", "R9:invented"]) }];
    const out = await explainAndWrite({
      verdict: "strong",
      findings: [finding("R1:moratorium")],
      facts: {},
      lang: "en",
      level: "company",
    });
    expect(out.reasons.map((r) => r.key)).toEqual(["R1:moratorium"]);
  });

  it("rejects malformed output, so the pipeline falls back to templates", async () => {
    script = [{ text: JSON.stringify({ sentence: "x", letter: "too short" }) }];
    await expect(
      explainAndWrite({ verdict: "strong", findings: [], facts: {}, lang: "en", level: "company" }),
    ).rejects.toThrow();
  });
});

describe("retry policy after a failed Gemini call", async () => {
  const { afterFailure } = await import("@/lib/gemini/client");
  const status = (s: number) => Object.assign(new Error(`status ${s}`), { status: s });
  const mid = { usedThinking: false, isLastModel: false };

  it("decides per error", () => {
    expect(afterFailure(Object.assign(new Error("x"), { name: "AbortError" }), mid)).toBe("stop");
    expect(afterFailure(status(400), { usedThinking: true, isLastModel: false })).toBe("retry-plain");
    expect(afterFailure(status(400), mid)).toBe("next-model");
    expect(afterFailure(status(404), mid)).toBe("next-model");
    expect(afterFailure(status(429), mid)).toBe("next-model");
    expect(afterFailure(status(429), { usedThinking: false, isLastModel: true })).toBe("retry");
    expect(afterFailure(status(503), mid)).toBe("retry");
    expect(afterFailure(status(403), mid)).toBe("stop");
    expect(afterFailure(new Error("network down"), mid)).toBe("retry");
  });
});

it("aborts an in-flight SDK request at the overall writing deadline", async () => {
  vi.useFakeTimers();
  try {
    script = ["wait-for-abort"];
    const request = withTimeout(
      (signal) => explainAndWrite({ signal, verdict: "worth", findings: [], facts: {}, lang: "en", level: "company" }),
      50_000,
    );
    const rejected = expect(request).rejects.toThrow("timeout");
    await vi.advanceTimersByTimeAsync(50_000);
    await rejected;
    expect(seen).toHaveLength(1);
    expect(seen[0].config.abortSignal.aborted).toBe(true);
  } finally {
    vi.useRealTimers();
  }
});
it("rejects malformed JSON returned by the document reader", async () => {
  script = [{ text: "{" }];
  await expect(extractDocuments(letter)).rejects.toBeInstanceOf(SyntaxError);
});
