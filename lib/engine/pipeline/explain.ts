import type { Explanation, Extracted, Lang } from "@/lib/types";
import { letterFactsFromExtracted, templateLetter } from "@/lib/appeal/letters";
import { templateExplanation } from "@/lib/content/copy";
import { explainAndWrite, withTimeout } from "@/lib/gemini";
import { errMessage, log } from "@/lib/infra/log";
import type { Decision } from "./decide";
import type { Upload } from "./uploads";

/** Gemini may take this long to explain and write before templates are used. */
const EXPLAIN_TIMEOUT_MS = 50_000;

/** 3 · Explain and write: Gemini, given only our findings. Never blocks: falls back to templates. */
export async function explain(
  x: Extracted,
  d: Decision,
  lang: Lang,
  files: Upload[],
): Promise<{ explanation: Explanation; letter: string }> {
  const facts = letterFactsFromExtracted(
    x,
    files.map((f) => f.kind),
  );
  const { verdict, findings, reasonType } = d;
  try {
    const out = await withTimeout(
      (signal) =>
        explainAndWrite({
          signal,
          verdict,
          findings,
          facts: { ...facts, reason: x.letter_reason_text, diagnosis: x.diagnosis_from_hospital },
          lang,
          level: "company",
        }),
      EXPLAIN_TIMEOUT_MS,
    );
    const fallback = templateExplanation(verdict, findings, x, reasonType, lang);
    return {
      explanation: {
        sentence: out.sentence,
        meaning: out.meaning,
        reasons: out.reasons.length ? out.reasons : fallback.reasons,
        terms: out.terms.length ? out.terms : fallback.terms,
      },
      letter: out.letter,
    };
  } catch (e) {
    log.warn("explanation from templates", { reason: errMessage(e) });
    return {
      explanation: templateExplanation(verdict, findings, x, reasonType, lang),
      letter: templateLetter({ level: "company", lang, verdict, facts, findings }),
    };
  }
}
