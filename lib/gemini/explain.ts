import "server-only";
import { z } from "zod";
import type { Finding, Lang, Level, Verdict } from "@/lib/types";
import { generate } from "./client";
import { LANG_NAME, STRING } from "./schema";

/** Writing the explanation and letter; the pipeline gives up a little later and uses templates. */
const WRITE_TIMEOUT_MS = 45_000;

// ---------- Explain and write ----------
const LEVEL_NAME: Record<Level, string> = {
  company: "an appeal letter to the insurance company's grievance officer",
  bima_bharosa: "a complaint text for IRDAI's Bima Bharosa portal",
  ombudsman: "a complaint letter to the Insurance Ombudsman",
};

const EXPLAIN_SCHEMA = {
  type: "object",
  properties: {
    sentence: {
      type: "string",
      description: "One or two short sentences stating the money and the verdict, matching the given verdict",
    },
    meaning: { type: "string", description: "Exactly 2 short sentences: what their letter means, in plain words" },
    reasons: {
      type: "array",
      items: {
        type: "object",
        properties: { key: STRING, title: STRING, body: STRING },
        required: ["key", "title", "body"],
      },
    },
    terms: {
      type: "array",
      description: "Up to 3 jargon words from their letter, kept in English, with a plain meaning",
      items: { type: "object", properties: { word: STRING, meaning: STRING }, required: ["word", "meaning"] },
    },
    letter: { type: "string" },
  },
  required: ["sentence", "meaning", "reasons", "terms", "letter"],
};

const ExplainZ = z.object({
  sentence: z.string().min(3),
  meaning: z.string().min(3),
  reasons: z.array(z.object({ key: z.string(), title: z.string(), body: z.string() })),
  terms: z.array(z.object({ word: z.string(), meaning: z.string() })).max(5),
  letter: z.string().min(40),
});
export type ExplainOut = z.infer<typeof ExplainZ>;

/** Write the explanation and appeal from the supplied findings. */
export async function explainAndWrite(input: {
  verdict: Verdict;
  findings: Finding[];
  facts: Record<string, unknown>;
  lang: Lang;
  level: Level;
  letterOnly?: boolean;
  signal?: AbortSignal;
}): Promise<ExplainOut> {
  const prompt = `You write for ClaimBack. A rules engine has ALREADY decided this case. You must not change its verdict or add facts.
Verdict (decided by our engine): ${input.verdict}
Findings (decided by our engine), in order: ${JSON.stringify(input.findings.map((f) => ({ key: f.key, strength: f.strength, title: f.title, explanation: f.explanation, quote: f.quote, source_doc: f.source_doc, page: f.page })))}
Facts read from the documents: ${JSON.stringify(input.facts)}

Write in ${LANG_NAME[input.lang]}.
1. "sentence": the verdict line. Name the money at stake. Never promise a win.
2. "meaning": exactly 2 sentences on what the insurer's letter means.
3. "reasons": one item per finding above, same order, same "key", max 3. Restate that finding simply. No new facts.
4. "terms": up to 3 jargon words from their letter, with plain meanings.
5. "letter": ${LEVEL_NAME[input.level]}. Polite and firm. Name the policy number, claim number, clause, dates and amounts from the facts. List each finding as a numbered point. Ask for a reply within 14 days when writing to the company. End with a list of attached documents and "[your phone number]". Use [brackets] for anything missing.
Style: short sentences of at most 15 words. Simple words, about a 6th-grade reading level. Active voice.`;
  const res = await generate(
    {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: {
        abortSignal: input.signal,
        responseMimeType: "application/json",
        responseJsonSchema: EXPLAIN_SCHEMA,
        temperature: 0.2,
      },
    },
    WRITE_TIMEOUT_MS,
    "explain",
  );
  const out = ExplainZ.parse(JSON.parse(res.text ?? "{}"));
  // Keep only reasons tied to a real finding.
  const keys = new Set(input.findings.map((f) => f.key));
  out.reasons = out.reasons.filter((r) => keys.has(r.key));
  return out;
}
