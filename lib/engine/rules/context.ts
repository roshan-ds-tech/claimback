import { isoDay, monthsBetween } from "@/lib/format";
import type { ClauseMatch, DocKind, Extracted, Finding, ReasonType, RuleId, Strength } from "@/lib/types";

export type RuleInput = {
  facts: Extracted;
  /** Final reason type. Our classifier wins when it disagrees with Gemini. */
  reasonType: ReasonType;
  /** False when our classifier and Gemini disagree: the case is marked "please check". */
  classifierAgrees: boolean;
  /** Top policy clauses from our pgvector search. */
  clauses: ClauseMatch[];
  /** ISO date used when the documents give no reference date. */
  today?: string;
};

type FindingInput = {
  rule: RuleId;
  strength: Strength;
  /** Stable id of this finding, used for its translated text (lib/content/copy.ts). */
  key: string;
  title: string;
  body: string;
  /** The exact words this finding rests on, and where they are. */
  quote: { text: string | null; doc: DocKind | null; page: number | null } | null;
  params?: Finding["params"];
};

/** A finding, with its quote kept only when there is quoted text. */
export function finding({ rule, strength, key, title, body, quote: q, params }: FindingInput): Finding {
  return {
    ...(params ? { params } : {}),
    rule,
    strength,
    key,
    title,
    explanation: body,
    quote: q?.text ?? null,
    source_doc: q?.text ? q.doc : null,
    page: q?.text ? q.page : null,
  };
}

/** Months of continuous cover, from the documents or computed from the start date. */
export function coverMonths(facts: Extracted, today?: string): number | null {
  if (typeof facts.continuous_cover_months === "number" && facts.continuous_cover_months >= 0)
    return facts.continuous_cover_months;
  if (!facts.policy_first_start_date) return null;
  const ref = facts.admission_date ?? facts.rejection_letter_date ?? today ?? isoDay(new Date());
  const m = monthsBetween(facts.policy_first_start_date, ref);
  return m >= 0 ? m : null;
}

/** Find the first matching policy quote. */
export function clauseQuote(clauses: ClauseMatch[], pattern?: RegExp) {
  const clause = pattern ? clauses.find((c) => pattern.test(c.text)) : clauses[0];
  if (!clause) return null;
  return { text: clause.text, doc: "policy" as DocKind, page: clause.page };
}

/** Keep the source of a quoted document passage. */
export function evidenceQuote(q: Extracted["evidence"][keyof Extracted["evidence"]]) {
  return q ? { text: q.text, doc: q.doc, page: q.page } : null;
}

/** What every rule needs: the facts, the reason type, the matched clauses, months of cover and the letter's quote. */
export type RuleCtx = {
  facts: Extracted;
  reasonType: ReasonType;
  clauses: ClauseMatch[];
  months: number | null;
  letterQ: ReturnType<typeof evidenceQuote>;
  classifierAgrees: boolean;
};
/** A rule sees the case and the findings of the rules before it (R7 needs them). */
export type Rule = (ctx: RuleCtx, soFar: Finding[]) => Finding[];
