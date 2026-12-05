/**
 * ClaimBack rules engine. Pure functions, no AI, no I/O.
 * The verdict and every deadline come from here (DESIGN.md §8 Step 2).
 */
import { addDays, addMonths, daysBetween, inr, isoDay, monthsBetween } from "./format";
import { OMBUDSMAN_LIMIT } from "./links";
import type {
  CaseEvent,
  ClauseMatch,
  DocKind,
  Extracted,
  Finding,
  Level,
  ReasonType,
  RuleId,
  Strength,
  Verdict,
} from "./types";

export type RuleInput = {
  x: Extracted;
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
export const MORATORIUM_MONTHS = 60;
/** R2: the waiting period for pre-existing diseases can't exceed 36 months. */
export const PED_MAX_MONTHS = 36;

const PED_REASONS: ReasonType[] = ["non_disclosure", "ped_waiting"];

function f(
  rule: RuleId,
  strength: Strength,
  key: string,
  title: string,
  explanation: string,
  q: { text: string | null; doc: DocKind | null; page: number | null } | null,
  params?: Finding["params"],
): Finding {
  return {
    ...(params ? { params } : {}),
    rule,
    strength,
    key,
    title,
    explanation,
    quote: q?.text ?? null,
    source_doc: q?.text ? q.doc : null,
    page: q?.text ? q.page : null,
  };
}

/** Months of continuous cover, from the documents or computed from the start date. */
export function coverMonths(x: Extracted, today?: string): number | null {
  if (typeof x.continuous_cover_months === "number" && x.continuous_cover_months >= 0) return x.continuous_cover_months;
  if (!x.policy_first_start_date) return null;
  const ref = x.admission_date ?? x.rejection_letter_date ?? today ?? isoDay(new Date());
  const m = monthsBetween(x.policy_first_start_date, ref);
  return m >= 0 ? m : null;
}

function clauseQuote(clauses: ClauseMatch[], pattern?: RegExp) {
  const c = pattern ? clauses.find((c) => pattern.test(c.text)) : clauses[0];
  if (!c) return null;
  return { text: c.text, doc: "policy" as DocKind, page: c.page };
}

function ev(q: Extracted["evidence"][keyof Extracted["evidence"]]) {
  return q ? { text: q.text, doc: q.doc, page: q.page } : null;
}

export function runRules(input: RuleInput): Finding[] {
  const { x, reasonType, classifierAgrees, clauses } = input;
  const out: Finding[] = [];
  const months = coverMonths(x, input.today);
  const letterQ = ev(x.evidence.letter_reason);
  const anyClauseCited = x.stated_reasons.some((r) => r.clause_cited && r.clause_cited.trim() !== "");

  // R1 · 5-year protection
  if (reasonType === "non_disclosure" && months !== null && months >= MORATORIUM_MONTHS) {
    const years = Math.floor(months / 12);
    if (!x.fraud_alleged) {
      out.push(
        f(
          "R1",
          "strong",
          "five_year",
          "Your policy has run for over 5 years",
          `Your cover has run for ${years} years without a break. After 5 years, they can't reject for non-disclosure unless they prove fraud.`,
          ev(x.evidence.policy_start) ?? clauseQuote(clauses, /moratorium|sixty|60 months|five years|5 years/i),
          { years },
        ),
      );
    } else {
      out.push(
        f(
          "R1",
          "check",
          "five_year_fraud",
          "They claim fraud. Ask for the proof.",
          `Your cover has run for ${years} years. After 5 years, only proven fraud allows this. Ask them to show the proof in writing.`,
          letterQ,
          { years },
        ),
      );
    }
  }

  // R2 · Old-illness waiting cap
  if (reasonType === "ped_waiting" && months !== null) {
    const period = Math.min(x.ped_waiting_months_in_policy ?? PED_MAX_MONTHS, PED_MAX_MONTHS);
    if (months >= period) {
      out.push(
        f(
          "R2",
          "strong",
          "ped_cap",
          "Your waiting period is already over",
          `You have ${months} months of cover. The waiting period for old illnesses is ${period} months at most.`,
          ev(x.evidence.policy_start) ?? clauseQuote(clauses, /waiting|pre-existing|PED/i),
          { months, period },
        ),
      );
    }
  }

  // R3 · Accident vs waiting period
  if (reasonType === "initial_waiting" && x.cause_from_hospital === "accident") {
    const exempt = x.accidents_exempt_from_initial_waiting;
    out.push(
      f(
        "R3",
        exempt === true ? "strong" : "check",
        "accident_waiting",
        "Accidents don't have a waiting period",
        exempt === true
          ? "The hospital says this was an accident. Your policy says the first waiting period does not apply to accidents."
          : "The hospital says this was an accident. Most policies cover accidents from day one. Ask them to check.",
        ev(x.evidence.diagnosis) ?? clauseQuote(clauses, /accident/i),
      ),
    );
  }

  // R4 · Unrelated illness (Gemini judges the relation; code applies the result)
  if (PED_REASONS.includes(reasonType) && x.diagnosis_from_hospital) {
    const illness = x.illness_cited ?? "the old illness";
    if (x.diagnosis_relation === "unrelated" || x.cause_from_hospital === "accident") {
      out.push(
        f(
          "R4",
          "strong",
          "unrelated_illness",
          `${cap(x.diagnosis_from_hospital)} has nothing to do with ${illness}`,
          `Your treatment was for ${x.diagnosis_from_hospital.toLowerCase()}. The letter doesn't say how ${illness} caused it.`,
          ev(x.evidence.diagnosis),
          { diagnosis: x.diagnosis_from_hospital.toLowerCase(), illness },
        ),
      );
    } else if (x.diagnosis_relation === "unclear") {
      out.push(
        f(
          "R4",
          "check",
          "relation_unclear",
          `Ask how ${illness} caused this`,
          `It is not clear that your treatment is linked to ${illness}. Ask them to explain the link in writing.`,
          ev(x.evidence.diagnosis),
          { illness },
        ),
      );
    }
  }

  // R1 (cont.) · no fraud is named, listed after the medical points.
  if (reasonType === "non_disclosure" && months !== null && months >= MORATORIUM_MONTHS && !x.fraud_alleged) {
    out.push(
      f(
        "R1",
        "strong",
        "no_fraud",
        "They name no fraud",
        "The letter gives no proof that you hid anything on purpose.",
        letterQ,
      ),
    );
  }

  // R5 · Room-rent cut on everything.
  // Kept at "check": the IRDAI Health Master Circular (29 May 2024) wording was not confirmed in time.
  if (reasonType === "room_rent_proportionate" && x.cut_applied_to_whole_bill !== false) {
    out.push(
      f(
        "R5",
        "check",
        "room_rent_whole_bill",
        "Medicines and implants can't be cut this way",
        "A room-rent cut should only touch room-linked charges. Ask for an item-wise breakup of the cut.",
        clauseQuote(clauses, /proportion|pharmacy|implant|consumable/i) ?? letterQ,
      ),
    );
  }

  // R5 (cont.) · they used a lower room limit than the schedule allows
  if (reasonType === "room_rent_proportionate" && x.room_rent_limit_per_day && x.room_rent_limit_applied && x.room_rent_limit_per_day > x.room_rent_limit_applied) {
    out.push(
      f(
        "R5",
        "check",
        "room_cap_higher",
        "Your room limit may be higher",
        `Your schedule allows ${inr(x.room_rent_limit_per_day)} a day. They used ${inr(x.room_rent_limit_applied)}.`,
        x.room_rent_limit_quote ? { text: x.room_rent_limit_quote.text, doc: x.room_rent_limit_quote.doc, page: x.room_rent_limit_quote.page } : null,
        { allowed: inr(x.room_rent_limit_per_day), used: inr(x.room_rent_limit_applied) },
      ),
    );
  }

  // R6 · Rejected for missing papers
  if (reasonType === "missing_documents") {
    out.push(
      f(
        "R6",
        "check",
        "missing_docs",
        "Missing papers can be sent later",
        "Ask them to list exactly which papers they need. Then ask them to reopen the claim.",
        letterQ,
      ),
    );
  }

  // R7 · Vague reason (no clause cited, generic reason, or our classifier and Gemini disagree)
  if (reasonType === "non_payable_items") {
    out.push(
      f("R7", "check", "non_payable", "Ask for the list of items they cut", "They say some items are not payable. Ask for an item-wise list, with the policy line for each.", clauseQuote(clauses, /non-payable|not payable|consumable/i) ?? letterQ),
    );
  }
  if (reasonType === "not_medically_necessary") {
    out.push(
      f("R7", "check", "medical_necessity", "Your doctor decided you needed this", "They say the stay was not needed. A note from your doctor can answer this.", letterQ),
    );
  }
  if (reasonType === "other" || (!anyClauseCited && reasonType !== "missing_documents")) {
    out.push(
      f(
        "R7",
        "check",
        "vague_reason",
        "They don't name the exact rule",
        "The letter does not quote a clause from your policy. You can ask for the exact clause in writing.",
        letterQ,
      ),
    );
  } else if (!classifierAgrees && out.every((o) => o.strength !== "strong")) {
    out.push(
      f(
        "R7",
        "check",
        "unclear_reason",
        "The reason is not clear",
        "Their letter can be read in more than one way. Ask them to explain the reason in plain words.",
        letterQ,
      ),
    );
  }

  // R8 · Clear exclusion
  if (reasonType === "exclusion") {
    const q = clauseQuote(clauses, /exclu/i) ?? letterQ;
    if (x.exclusion_matches_diagnosis === true && q) {
      out.push(f("R8", "valid", "clear_exclusion", "This treatment is excluded in plain words", "Your policy lists it under things it will not pay for.", q));
    } else if (x.exclusion_matches_diagnosis === false) {
      out.push(
        f("R8", "check", "exclusion_mismatch", "The exclusion may not fit your treatment", "The rule they quote is about something else. Ask them to explain how it applies.", q),
      );
    }
  }

  if (out.length === 0) {
    out.push(
      f(
        "R0",
        "valid",
        "policy_supports",
        "Your policy seems to support their decision",
        "We found no rule that goes against it. You can still ask them to review it.",
        clauseQuote(clauses) ?? letterQ,
      ),
    );
  }

  return dedupe(out);
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function dedupe(list: Finding[]): Finding[] {
  const seen = new Set<string>();
  const rank: Record<Strength, number> = { strong: 0, check: 1, valid: 2 };
  return list
    .filter((x) => (seen.has(x.key) ? false : (seen.add(x.key), true)))
    .sort((a, b) => rank[a.strength] - rank[b.strength]);
}

/** Any strong → Strong case. Otherwise any check → Worth appealing. Otherwise → Looks valid. */
export function verdictFrom(findings: Finding[]): Verdict {
  if (findings.some((x) => x.strength === "strong")) return "strong";
  if (findings.some((x) => x.strength === "check")) return "worth";
  return "valid";
}

export function disputedAmount(claimed: number | null, approved: number | null): number | null {
  if (claimed === null) return null;
  return Math.max(0, claimed - (approved ?? 0));
}

// ---------------- D1 · Deadlines and D2 · Where to go ----------------

export const COMPANY_REPLY_DAYS = 14; // shown as "about 2 weeks"
export const OMBUDSMAN_WAIT_MONTHS = 1;
export const OMBUDSMAN_FILE_MONTHS = 12;
export const CONSUMER_FILE_MONTHS = 24;

export type Stage = "not_sent" | "waiting_company" | "company_replied" | "waiting_irdai" | "at_ombudsman";

export type Plan = {
  stage: Stage;
  level: Level;
  ombudsmanAvailable: boolean;
  companyReplyBy: string | null;
  ombudsmanOpensOn: string | null;
  ombudsmanFileBy: string | null;
  consumerFileBy: string | null;
  next: { kind: "send_now" | "company_reply" | "irdai_reply" | "ombudsman_file_by" | "ombudsman_hearing"; date: string | null; daysLeft: number | null };
  /** 1-based step for the progress chip (out of 5). */
  step: number;
};

export function plan(opts: { rejectionDate: string | null; events: CaseEvent[]; disputed: number | null; today?: string }): Plan {
  const today = opts.today ?? isoDay(new Date());
  const last = (t: CaseEvent["type"]) =>
    opts.events
      .filter((e) => e.type === t)
      .map((e) => e.happened_on)
      .sort()
      .pop() ?? null;
  const sent = last("sent_to_company");
  const reply = last("reply_received");
  const irdai = last("sent_to_irdai");
  const ombud = last("sent_to_ombudsman");

  const ombudsmanAvailable = opts.disputed === null || opts.disputed <= OMBUDSMAN_LIMIT;
  const companyReplyBy = sent ? addDays(sent, COMPANY_REPLY_DAYS) : null;
  const opensBasis = reply ?? (sent ? addMonths(sent, OMBUDSMAN_WAIT_MONTHS) : null);
  const ombudsmanOpensOn = ombudsmanAvailable ? opensBasis : null;
  const ombudsmanFileBy = ombudsmanAvailable && opensBasis ? addMonths(opensBasis, OMBUDSMAN_FILE_MONTHS) : null;
  const consumerFileBy = addMonths(opts.rejectionDate ?? sent ?? today, CONSUMER_FILE_MONTHS);

  const left = (d: string | null) => (d ? daysBetween(today, d) : null);

  let stage: Stage = "not_sent";
  let level: Level = "company";
  let next: Plan["next"] = { kind: "send_now", date: null, daysLeft: null };
  let step = 1;
  if (ombud) {
    stage = "at_ombudsman";
    level = "ombudsman";
    next = { kind: "ombudsman_hearing", date: null, daysLeft: null };
    step = 4;
  } else if (irdai) {
    stage = "waiting_irdai";
    level = "bima_bharosa";
    const d = addDays(irdai, COMPANY_REPLY_DAYS);
    next = { kind: "irdai_reply", date: d, daysLeft: left(d) };
    step = 3;
  } else if (reply || (sent && companyReplyBy && today > companyReplyBy)) {
    stage = "company_replied";
    level = "bima_bharosa";
    const d = ombudsmanFileBy ?? consumerFileBy;
    next = { kind: "ombudsman_file_by", date: d, daysLeft: left(d) };
    step = 3;
  } else if (sent) {
    stage = "waiting_company";
    next = { kind: "company_reply", date: companyReplyBy, daysLeft: left(companyReplyBy) };
    step = 2;
  }
  return { stage, level, ombudsmanAvailable, companyReplyBy, ombudsmanOpensOn, ombudsmanFileBy, consumerFileBy, next, step };
}
