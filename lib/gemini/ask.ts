import "server-only";
import { z } from "zod";
import type { Finding, Lang, Verdict } from "@/lib/types";
import { generate } from "./client";
import { LANG_NAME, STRING } from "./schema";

/** Each source is cut to this length in the prompt; an answer must come within the timeout. */
const MAX_SOURCE_CHARS = 3000;
const ASK_TIMEOUT_MS = 30_000;

// ---------- Ask about your policy (grounded Q&A) ----------
export type AskSource = { id: string; label: string; text: string };
export type AskAnswer = {
  found: boolean;
  answer: string;
  citations: { id: string; label: string; quote: string }[];
  verified: boolean;
};

const ASK_SCHEMA = {
  type: "object",
  properties: {
    found: { type: "boolean", description: "true only if the sources answer the question" },
    answer: { type: "string", description: "2 to 4 short sentences in plain words" },
    citations: {
      type: "array",
      items: {
        type: "object",
        properties: {
          source_id: STRING,
          quote: { type: "string", description: "Copied word for word from that source, at most 30 words" },
        },
        required: ["source_id", "quote"],
      },
    },
  },
  required: ["found", "answer", "citations"],
};
const AskZ = z.object({
  found: z.boolean(),
  answer: z.string().min(1).max(1200),
  citations: z.array(z.object({ source_id: z.string(), quote: z.string() })).max(4),
});

const squash = (s: string) =>
  s
    .toLowerCase()
    .replace(/[“”"']/g, "")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Answers a family's question using ONLY their own documents. Every quote Gemini cites is checked word for word
 * against the source it names; quotes that don't match are dropped, and an answer with no matching quote is
 * marked unverified so the page says to confirm with the insurer.
 */
export async function askDocuments(input: {
  question: string;
  lang: Lang;
  sources: AskSource[];
  verdict: Verdict | null;
  findings: Finding[];
}): Promise<AskAnswer> {
  const prompt = `You answer one question from a family about their Indian health-insurance claim for ClaimBack.
Use ONLY the sources below. They are the family's own documents. Do not use outside knowledge about any insurer.
If the sources don't answer the question, set found=false and say so in one sentence, then suggest asking the insurer in writing.
Never promise a result. Never give legal advice. Do not change or second-guess the assessment below; it was decided by rules.
Assessment by ClaimBack's rules engine: verdict=${input.verdict ?? "unknown"}; findings=${JSON.stringify(input.findings.map((f) => f.title))}

Sources:
${input.sources.map((s) => `[${s.id}] (${s.label})\n${s.text.slice(0, MAX_SOURCE_CHARS)}`).join("\n\n")}

Question: ${input.question}

Answer in ${LANG_NAME[input.lang]}, 2 to 4 short sentences, simple words. Cite 1 to 3 sources: copy the exact supporting words (in their original language) into "quote".`;
  const res = await generate(
    {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: { responseMimeType: "application/json", responseJsonSchema: ASK_SCHEMA, temperature: 0 },
    },
    ASK_TIMEOUT_MS,
    "ask",
  );
  const out = AskZ.parse(JSON.parse(res.text ?? "{}"));
  const byId = new Map(input.sources.map((s) => [s.id, s]));
  const citations = out.citations
    .map((c) => ({ src: byId.get(c.source_id), quote: c.quote.trim() }))
    .filter((c): c is { src: AskSource; quote: string } =>
      Boolean(c.src && c.quote.length >= 6 && squash(c.src.text).includes(squash(c.quote))),
    )
    .map((c) => ({ id: c.src.id, label: c.src.label, quote: c.quote }));
  return { found: out.found, answer: out.answer.trim(), citations, verified: !out.found || citations.length > 0 };
}
