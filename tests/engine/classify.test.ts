import { describe, expect, it } from "vitest";
import { keywordClassify, reconcile, vote } from "@/lib/engine/classify";

import { REASON_EXAMPLES } from "@/lib/fixtures/reason-examples";
import { REASON_TYPES } from "@/lib/types";

describe("our reason classifier", () => {
  it("has 10 labelled examples for each of the 9 types", () => {
    expect(Object.keys(REASON_EXAMPLES).sort()).toEqual([...REASON_TYPES].sort());
    for (const t of REASON_TYPES) expect(REASON_EXAMPLES[t]).toHaveLength(10);
  });
  it("k-NN: majority vote wins; confidence is the mean similarity of the winning votes", () => {
    const c = vote([
      { reason_type: "non_disclosure", similarity: 0.9 },
      { reason_type: "ped_waiting", similarity: 0.88 },
      { reason_type: "non_disclosure", similarity: 0.8 },
      { reason_type: "non_disclosure", similarity: 0.7 },
      { reason_type: "exclusion", similarity: 0.6 },
    ]);
    expect(c).toEqual({ type: "non_disclosure", confidence: 0.8, method: "knn" });
  });
  it("k-NN: ties are broken by total similarity", () => {
    expect(
      vote([
        { reason_type: "exclusion", similarity: 0.5 },
        { reason_type: "missing_documents", similarity: 0.9 },
      ])?.type,
    ).toBe("missing_documents");
  });
  it("ignores unknown labels and returns null for nothing", () => {
    expect(vote([{ reason_type: "bogus", similarity: 1 }])).toBeNull();
  });
  it("keyword fallback is deterministic", () => {
    expect(keywordClassify("Proportionate deduction applied as room exceeded eligible category").type).toBe(
      "room_rent_proportionate",
    );
    expect(keywordClassify("repudiated for non-disclosure of diabetes").type).toBe("non_disclosure");
    expect(keywordClassify("Claim not payable").type).toBe("other");
  });
  it("our classifier wins when it disagrees with Gemini", () => {
    expect(reconcile({ type: "exclusion", confidence: 0.8, method: "knn" }, "non_disclosure")).toEqual({
      type: "exclusion",
      agrees: false,
    });
    expect(reconcile({ type: "exclusion", confidence: 0.8, method: "knn" }, "exclusion")).toEqual({
      type: "exclusion",
      agrees: true,
    });
  });
});
