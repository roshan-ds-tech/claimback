import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { runRules, verdictFrom } from "@/lib/engine/rules";
import { SAMPLES } from "@/lib/fixtures/samples";
import cache from "@/lib/fixtures/testkit-cache.json";
import { REASON_TYPES, type Extracted } from "@/lib/types";

it("preserves every ordered finding and verdict across reasons and classifier agreement", () => {
  const fixtures = [
    ...SAMPLES.map(({ slug: id, x: facts, clauses }) => ({ id, facts, clauses })),
    ...Object.entries(cache).map(([id, { extracted }]) => ({
      id,
      facts: extracted as Extracted,
      clauses: extracted.policy_text_chunks.map((chunk) => ({ ...chunk, similarity: 1 })),
    })),
  ];
  const digests = Object.fromEntries(
    fixtures.map(({ id, facts, clauses }) => {
      const matrix = REASON_TYPES.flatMap((reasonType) =>
        [true, false].map((classifierAgrees) => {
          const findings = runRules({ facts, clauses, reasonType, classifierAgrees, today: "2026-12-05" });
          return { reasonType, classifierAgrees, findings, verdict: verdictFrom(findings) };
        }),
      );
      return [id, createHash("sha256").update(JSON.stringify(matrix)).digest("hex")];
    }),
  );
  expect(digests).toMatchInlineSnapshot(`
    {
      "strong": "a7ab21db20444a396570855faf092cd8192105b93c551caedcccf1ce2efc3210",
      "tc1": "a3e3579a5594f43ae36cad524d884c07e84ebc722e80f19202d8fce1c22eeba3",
      "tc2": "821f80760aabdf6f6c197d917c1378d6dbdb5422e1cb505d275562303f49e5dc",
      "tc3": "a7ade18ea357bd10396a272abf426021cf098419f955076923da36193f0eb42a",
      "tc4": "62d5c2a70284438aac780d5275f894d5c4c943227acb8a863c0792209ad4ee58",
      "tc5": "e8f3400becb4ad7a2cba780c34e16d18fe09aea943be6923d66bcad6967d3e06",
      "tc6": "64e7b250890598e9f4fbc27ab12f3c8ac0d89933a6c3da01a89247e3f3cdcb41",
      "valid": "3bf7da3905c02c4080356d865040fc68d578be14d260a28b037aad65bd7dd5aa",
      "worth": "4f05daf6118a43f3f37d50c73eefa5d0e22e59695960bee29eeb746b6b346686",
    }
  `);
});
