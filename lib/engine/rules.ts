/**
 * ClaimBack rules engine (R1–R8). Pure functions, no AI, no I/O: the verdict comes from here.
 * Deadlines (D1, D2) are in ./deadlines.ts.
 */
import { inr, isoDay, monthsBetween } from "@/lib/format";
import type { ClauseMatch, DocKind, Extracted, Finding, ReasonType, RuleId, Strength, Verdict } from "@/lib/types";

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

/** R1: after 60 months of continuous cover, non-disclosure can't be used unless fraud is proven. */
const MORATORIUM_MONTHS = 60;
/** R2: the waiting period for pre-existing diseases can't exceed 36 months. */
const PED_MAX_MONTHS = 36;

const PED_REASONS: ReasonType[] = ["non_disclosure", "ped_waiting"];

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
function finding({ rule, strength, key, title, body, quote: q, params }: FindingInput): Finding {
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

function clauseQuote(clauses: ClauseMatch[], pattern?: RegExp) {
  const clause = pattern ? clauses.find((c) => pattern.test(c.text)) : clauses[0];
  if (!clause) return null;
  return { text: clause.text, doc: "policy" as DocKind, page: clause.page };
}

function evidenceQuote(q: Extracted["evidence"][keyof Extracted["evidence"]]) {
  return q ? { text: q.text, doc: q.doc, page: q.page } : null;
}

/** What every rule needs: the facts, the reason type, the matched clauses, months of cover and the letter's quote. */
type RuleCtx = {
  facts: Extracted;
  reasonType: ReasonType;
  clauses: ClauseMatch[];
  months: number | null;
  letterQ: ReturnType<typeof evidenceQuote>;
  classifierAgrees: boolean;
};
/** A rule sees the case and the findings of the rules before it (R7 needs them). */
type Rule = (ctx: RuleCtx, soFar: Finding[]) => Finding[];

/** Months of cover when a non-disclosure rejection is past the 5-year moratorium, else null. */
const monthsPastMoratorium = (ctx: RuleCtx) =>
  ctx.reasonType === "non_disclosure" && ctx.months !== null && ctx.months >= MORATORIUM_MONTHS ? ctx.months : null;

/** R1 · 5-year protection: after 60 months a non-disclosure rejection needs proven fraud. */
const r1FiveYear: Rule = (ctx) => {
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
const r1NoFraud: Rule = (ctx) =>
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
const r2PedCap: Rule = ({ facts, reasonType, clauses, months }) => {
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
const r3Accident: Rule = ({ facts, reasonType, clauses }) => {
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
const r4Unrelated: Rule = ({ facts, reasonType }) => {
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

/**
 * R5 · Room-rent cut on everything, and a lower room limit than the schedule allows.
 * Kept at "check": the IRDAI Health Master Circular (29 May 2024) wording was not confirmed in time.
 */
const r5RoomRent: Rule = ({ facts, reasonType, clauses, letterQ }) => {
  if (reasonType !== "room_rent_proportionate") return [];
  const out: Finding[] = [];
  if (facts.cut_applied_to_whole_bill !== false) {
    out.push(
      finding({
        rule: "R5",
        strength: "check",
        key: "room_rent_whole_bill",
        title: "Medicines and implants can't be cut this way",
        body: "A room-rent cut should only touch room-linked charges. Ask for an item-wise breakup of the cut.",
        quote: clauseQuote(clauses, /proportion|pharmacy|implant|consumable/i) ?? letterQ,
      }),
    );
  }
  if (
    facts.room_rent_limit_per_day &&
    facts.room_rent_limit_applied &&
    facts.room_rent_limit_per_day > facts.room_rent_limit_applied
  ) {
    const q = facts.room_rent_limit_quote;
    out.push(
      finding({
        rule: "R5",
        strength: "check",
        key: "room_cap_higher",
        title: "Your room limit may be higher",
        body: `Your schedule allows ${inr(facts.room_rent_limit_per_day)} a day. They used ${inr(facts.room_rent_limit_applied)}.`,
        quote: evidenceQuote(q),
        params: { allowed: inr(facts.room_rent_limit_per_day), used: inr(facts.room_rent_limit_applied) },
      }),
    );
  }
  return out;
};

/** R6 · Rejected for missing papers: they can be sent later. */
const r6MissingDocs: Rule = ({ reasonType, letterQ }) =>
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
const r7AskWhy: Rule = ({ reasonType, clauses, letterQ }) => {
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
const r7Vague: Rule = (ctx, soFar) => {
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
const r8Exclusion: Rule = ({ facts, reasonType, clauses, letterQ }) => {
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
const r0PolicySupports = ({ clauses, letterQ }: RuleCtx) =>
  finding({
    rule: "R0",
    strength: "valid",
    key: "policy_supports",
    title: "Your policy seems to support their decision",
    body: "We found no rule that goes against it. You can still ask them to review it.",
    quote: clauseQuote(clauses) ?? letterQ,
  });

/** The rules, in the order their findings are listed (the medical points come before "they name no fraud"). */
const RULES: Rule[] = [
  r1FiveYear,
  r2PedCap,
  r3Accident,
  r4Unrelated,
  r1NoFraud,
  r5RoomRent,
  r6MissingDocs,
  r7AskWhy,
  r7Vague,
  r8Exclusion,
];

/** Runs R1–R8 in a fixed order (the order findings are shown in) and returns the findings, without duplicates. */
export function runRules(input: RuleInput): Finding[] {
  const ctx: RuleCtx = {
    facts: input.facts,
    reasonType: input.reasonType,
    clauses: input.clauses,
    classifierAgrees: input.classifierAgrees,
    months: coverMonths(input.facts, input.today),
    letterQ: evidenceQuote(input.facts.evidence.letter_reason),
  };
  const out = RULES.reduce<Finding[]>((soFar, rule) => [...soFar, ...rule(ctx, soFar)], []);
  return dedupe(out.length ? out : [r0PolicySupports(ctx)]);
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** The first finding for each key, strongest first (stable within a strength, so rule order is kept). */
function dedupe(list: Finding[]): Finding[] {
  const rank: Record<Strength, number> = { strong: 0, check: 1, valid: 2 };
  const seen = new Set<string>();
  const unique: Finding[] = [];
  for (const f of list) {
    if (seen.has(f.key)) continue;
    seen.add(f.key);
    unique.push(f);
  }
  return unique.sort((a, b) => rank[a.strength] - rank[b.strength]);
}

/** Any strong → Strong case. Otherwise any check → Worth appealing. Otherwise → Looks valid. */
export function verdictFrom(findings: Finding[]): Verdict {
  if (findings.some((f) => f.strength === "strong")) return "strong";
  if (findings.some((f) => f.strength === "check")) return "worth";
  return "valid";
}

export function disputedAmount(claimed: number | null, approved: number | null): number | null {
  if (claimed === null) return null;
  return Math.max(0, claimed - (approved ?? 0));
}
