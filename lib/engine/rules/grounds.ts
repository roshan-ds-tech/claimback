import { finding, clauseQuote, type Rule, type RuleCtx } from "./context";

/** R6 · Rejected for missing papers: they can be sent later. */
export const r6MissingDocs: Rule = ({ reasonType, letterQ }) =>
  reasonType === "missing_documents"
    ? [
        finding({
          rule: "R6",
          strength: "check",
          key: "missing_docs",
          title: "Missing papers can be sent later",
          body: "Ask them to list exactly which papers they need. Then ask them to reopen the claim.",
          quote: letterQ,
        }),
      ]
    : [];

/** R7 · Reasons that need explaining: non-payable items and medical necessity. */
export const r7AskWhy: Rule = ({ reasonType, clauses, letterQ }) => {
  if (reasonType === "non_payable_items") {
    return [
      finding({
        rule: "R7",
        strength: "check",
        key: "non_payable",
        title: "Ask for the list of items they cut",
        body: "They say some items are not payable. Ask for an item-wise list, with the policy line for each.",
        quote: clauseQuote(clauses, /non-payable|not payable|consumable/i) ?? letterQ,
      }),
    ];
  }
  if (reasonType === "not_medically_necessary") {
    return [
      finding({
        rule: "R7",
        strength: "check",
        key: "medical_necessity",
        title: "Your doctor decided you needed this",
        body: "They say the stay was not needed. A note from your doctor can answer this.",
        quote: letterQ,
      }),
    ];
  }
  return [];
};

/** R7 · Vague reason: no clause cited or a generic reason; or, with nothing strong so far, our classifier and Gemini disagree. */
export const r7Vague: Rule = (ctx, soFar) => {
  const anyClauseCited = ctx.facts.stated_reasons.some((r) => r.clause_cited && r.clause_cited.trim() !== "");
  if (ctx.reasonType === "other" || (!anyClauseCited && ctx.reasonType !== "missing_documents")) {
    return [
      finding({
        rule: "R7",
        strength: "check",
        key: "vague_reason",
        title: "They don't name the exact rule",
        body: "The letter does not quote a clause from your policy. You can ask for the exact clause in writing.",
        quote: ctx.letterQ,
      }),
    ];
  }
  if (!ctx.classifierAgrees && soFar.every((o) => o.strength !== "strong")) {
    return [
      finding({
        rule: "R7",
        strength: "check",
        key: "unclear_reason",
        title: "The reason is not clear",
        body: "Their letter can be read in more than one way. Ask them to explain the reason in plain words.",
        quote: ctx.letterQ,
      }),
    ];
  }
  return [];
};

/** R8 · Exclusion: valid when the policy excludes it in plain words; a check when it doesn't fit the treatment. */
export const r8Exclusion: Rule = ({ facts, reasonType, clauses, letterQ }) => {
  if (reasonType !== "exclusion") return [];
  const q = clauseQuote(clauses, /exclu/i) ?? letterQ;
  if (facts.exclusion_matches_diagnosis === true && q)
    return [
      finding({
        rule: "R8",
        strength: "valid",
        key: "clear_exclusion",
        title: "This treatment is excluded in plain words",
        body: "Your policy lists it under things it will not pay for.",
        quote: q,
      }),
    ];
  if (facts.exclusion_matches_diagnosis === false)
    return [
      finding({
        rule: "R8",
        strength: "check",
        key: "exclusion_mismatch",
        title: "The exclusion may not fit your treatment",
        body: "The rule they quote is about something else. Ask them to explain how it applies.",
        quote: q,
      }),
    ];
  return [];
};

/** R0 · Nothing found against the decision. */
export const r0PolicySupports = ({ clauses, letterQ }: RuleCtx) =>
  finding({
    rule: "R0",
    strength: "valid",
    key: "policy_supports",
    title: "Your policy seems to support their decision",
    body: "We found no rule that goes against it. You can still ask them to review it.",
    quote: clauseQuote(clauses) ?? letterQ,
  });
