/**
 * D1 · Deadlines and D2 · Where to go next. Pure date arithmetic over the family's events: when the insurer must
 * reply, when the Ombudsman opens and closes, and the consumer-court limit. No AI.
 */
import { OMBUDSMAN_LIMIT } from "@/lib/content/links";
import { addDays, addMonths, daysBetween, isoDay } from "@/lib/format";
import type { CaseEvent, Level } from "@/lib/types";

export const COMPANY_REPLY_DAYS = 14; // shown as "about 2 weeks"
const OMBUDSMAN_WAIT_MONTHS = 1;
const OMBUDSMAN_FILE_MONTHS = 12;
const CONSUMER_FILE_MONTHS = 24;

/** Steps on the way to a resolution: send, wait, IRDAI, Ombudsman, decision. */
export const PLAN_STEPS = 5;

export type EscalationStage = "not_sent" | "waiting_company" | "company_replied" | "waiting_irdai" | "at_ombudsman";

export type Plan = {
  stage: EscalationStage;
  level: Level;
  ombudsmanAvailable: boolean;
  companyReplyBy: string | null;
  ombudsmanOpensOn: string | null;
  ombudsmanFileBy: string | null;
  consumerFileBy: string | null;
  next: {
    kind: "send_now" | "company_reply" | "irdai_reply" | "ombudsman_file_by" | "ombudsman_hearing";
    date: string | null;
    daysLeft: number | null;
  };
  /** 1-based step for the progress bar (out of PLAN_STEPS). */
  step: number;
};

export function plan(opts: {
  rejectionDate: string | null;
  events: CaseEvent[];
  disputed: number | null;
  today?: string;
}): Plan {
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

  let stage: EscalationStage = "not_sent";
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
  return {
    stage,
    level,
    ombudsmanAvailable,
    companyReplyBy,
    ombudsmanOpensOn,
    ombudsmanFileBy,
    consumerFileBy,
    next,
    step,
  };
}
