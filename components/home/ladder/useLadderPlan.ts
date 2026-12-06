"use client";
import { useMemo, useState } from "react";
import { OMBUDSMAN_LIMIT } from "@/lib/content/links";
import { COMPANY_REPLY_DAYS, plan } from "@/lib/engine/deadlines";
import { addDays, isoDay } from "@/lib/format";
import type { CaseEvent } from "@/lib/types";

export type Wrote = "no" | "yes";
export type Reply = "waiting" | "noReply" | "replied";
export type Big = "no" | "yes";
export type StepState = "done" | "now" | "later" | "skip";

/** Demo amounts on either side of the Ombudsman's ₹50 lakh limit. */
const ABOVE_OMBUDSMAN_LIMIT = OMBUDSMAN_LIMIT + 10_00_000;
const BELOW_OMBUDSMAN_LIMIT = 1_00_000;
/** "No reply" means the insurer's 14 days have passed. */
const DAYS_SINCE_SENT_WITHOUT_REPLY = COMPANY_REPLY_DAYS + 1;

/**
 * The three answers on the home page ("have you written to them?", "did they reply?", "over ₹50 lakh?") turned
 * into the state of each step on the ladder, with real deadlines from the rules engine.
 */
export function useLadderPlan() {
  const [wrote, setWrote] = useState<Wrote>("no");
  const [reply, setReply] = useState<Reply>("waiting");
  const [big, setBig] = useState<Big>("no");
  const today = isoDay(new Date());

  const p = useMemo(() => {
    const events: CaseEvent[] = [];
    if (wrote === "yes") {
      const sentOn = reply === "noReply" ? addDays(today, -DAYS_SINCE_SENT_WITHOUT_REPLY) : today;
      events.push({ type: "sent_to_company", happened_on: sentOn });
      if (reply === "replied") events.push({ type: "reply_received", happened_on: today });
    }
    return plan({
      rejectionDate: today,
      events,
      disputed: big === "yes" ? ABOVE_OMBUDSMAN_LIMIT : BELOW_OMBUDSMAN_LIMIT,
      today,
    });
  }, [wrote, reply, big, today]);

  // Insurer → IRDAI → Ombudsman → consumer court.
  const movedOn = wrote === "yes" && reply !== "waiting";
  const states: StepState[] = [
    movedOn ? "done" : "now",
    movedOn ? "now" : "later",
    big === "yes" ? "skip" : "later",
    "later",
  ];

  /** The date that matters for step i, if any: when the insurer must reply, or the last day to file. */
  const deadline = (i: number): { kind: "replyBy" | "replyByFromToday" | "fileBy"; date: string } | null => {
    if (i === 0 && wrote === "no") return { kind: "replyByFromToday", date: addDays(today, COMPANY_REPLY_DAYS) };
    if (i === 0 && reply === "waiting" && p.companyReplyBy) return { kind: "replyBy", date: p.companyReplyBy };
    if (i === 2 && p.ombudsmanFileBy) return { kind: "fileBy", date: p.ombudsmanFileBy };
    if (i === 3 && p.consumerFileBy) return { kind: "fileBy", date: p.consumerFileBy };
    return null;
  };

  return { wrote, setWrote, reply, setReply, big, setBig, states, deadline };
}
