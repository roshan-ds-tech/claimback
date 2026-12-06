import type { ReasonType } from "@/lib/types";
import { finding, evidenceQuote, clauseQuote, type Rule, type RuleCtx } from "./context";

/** R1: after 60 months of continuous cover, non-disclosure can't be used unless fraud is proven. */
const MORATORIUM_MONTHS = 60;
/** R2: the waiting period for pre-existing diseases can't exceed 36 months. */
const PED_MAX_MONTHS = 36;

const PED_REASONS: ReasonType[] = ["non_disclosure", "ped_waiting"];

/** Months of cover when a non-disclosure rejection is past the 5-year moratorium, else null. */
const monthsPastMoratorium = (ctx: RuleCtx) =>
  ctx.reasonType === "non_disclosure" && ctx.months !== null && ctx.months >= MORATORIUM_MONTHS ? ctx.months : null;

/** R1 · 5-year protection: after 60 months a non-disclosure rejection needs proven fraud. */
export const r1FiveYear: Rule = (ctx) => {
  const months = monthsPastMoratorium(ctx);
  if (months === null) return [];
  const { facts, clauses, letterQ } = ctx;
  const years = Math.floor(months / 12);
  return facts.fraud_alleged
    ? [
        finding({
          rule: "R1",
          strength: "check",
          key: "five_year_fraud",
          title: "They claim fraud. Ask for the proof.",
          body: `Your cover has run for ${years} years. After 5 years, only proven fraud allows this. Ask them to show the proof in writing.`,
          quote: letterQ,
          params: { years },
        }),
      ]
    : [
        finding({
          rule: "R1",
          strength: "strong",
          key: "five_year",
          title: "Your policy has run for over 5 years",
          body: `Your cover has run for ${years} years without a break. After 5 years, they can't reject for non-disclosure unless they prove fraud.`,
          quote:
            evidenceQuote(facts.evidence.policy_start) ??
            clauseQuote(clauses, /moratorium|sixty|60 months|five years|5 years/i),
          params: { years },
        }),
      ];
};

/** R1 (cont.) · no fraud is named. Listed after the medical points. */
export const r1NoFraud: Rule = (ctx) =>
  monthsPastMoratorium(ctx) !== null && !ctx.facts.fraud_alleged
    ? [
        finding({
          rule: "R1",
          strength: "strong",
          key: "no_fraud",
          title: "They name no fraud",
          body: "The letter gives no proof that you hid anything on purpose.",
          quote: ctx.letterQ,
        }),
      ]
    : [];

/** R2 · Old-illness waiting cap: at most 36 months, whatever the policy says. */
export const r2PedCap: Rule = ({ facts, reasonType, clauses, months }) => {
  if (reasonType !== "ped_waiting" || months === null) return [];
  const period = Math.min(facts.ped_waiting_months_in_policy ?? PED_MAX_MONTHS, PED_MAX_MONTHS);
  if (months < period) return [];
  return [
    finding({
      rule: "R2",
      strength: "strong",
      key: "ped_cap",
      title: "Your waiting period is already over",
      body: `You have ${months} months of cover. The waiting period for old illnesses is ${period} months at most.`,
      quote: evidenceQuote(facts.evidence.policy_start) ?? clauseQuote(clauses, /waiting|pre-existing|PED/i),
      params: { months, period },
    }),
  ];
};

/** R3 · Accident vs the first waiting period. */
export const r3Accident: Rule = ({ facts, reasonType, clauses }) => {
  if (reasonType !== "initial_waiting" || facts.cause_from_hospital !== "accident") return [];
  const exempt = facts.accidents_exempt_from_initial_waiting === true;
  return [
    finding({
      rule: "R3",
      strength: exempt ? "strong" : "check",
      key: "accident_waiting",
      title: "Accidents don't have a waiting period",
      body: exempt
        ? "The hospital says this was an accident. Your policy says the first waiting period does not apply to accidents."
        : "The hospital says this was an accident. Most policies cover accidents from day one. Ask them to check.",
      quote: evidenceQuote(facts.evidence.diagnosis) ?? clauseQuote(clauses, /accident/i),
    }),
  ];
};

/** R4 · Unrelated illness. Gemini judges the relation; this code applies the result. */
export const r4Unrelated: Rule = ({ facts, reasonType }) => {
  if (!PED_REASONS.includes(reasonType) || !facts.diagnosis_from_hospital) return [];
  const illness = facts.illness_cited ?? "the old illness";
  const diagnosis = facts.diagnosis_from_hospital;
  if (facts.diagnosis_relation === "unrelated" || facts.cause_from_hospital === "accident") {
    return [
      finding({
        rule: "R4",
        strength: "strong",
        key: "unrelated_illness",
        title: `${cap(diagnosis)} has nothing to do with ${illness}`,
        body: `Your treatment was for ${diagnosis.toLowerCase()}. The letter doesn't say how ${illness} caused it.`,
        quote: evidenceQuote(facts.evidence.diagnosis),
        params: { diagnosis: diagnosis.toLowerCase(), illness },
      }),
    ];
  }
  if (facts.diagnosis_relation === "unclear") {
    return [
      finding({
        rule: "R4",
        strength: "check",
        key: "relation_unclear",
        title: `Ask how ${illness} caused this`,
        body: `It is not clear that your treatment is linked to ${illness}. Ask them to explain the link in writing.`,
        quote: evidenceQuote(facts.evidence.diagnosis),
        params: { illness },
      }),
    ];
  }
  return [];
};

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
