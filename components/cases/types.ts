import type { Plan } from "@/lib/engine/deadlines";
import type { CaseEvent, Verdict } from "@/lib/types";

/** One of the visitor's cases, as the list needs it. */
export type CaseSummary = {
  id: string;
  status: string;
  verdict: Verdict | null;
  patient: string | null;
  treatment: string | null;
  reason_type: string | null;
  disputed_amount: number | null;
  claimed_amount: number | null;
  rejection_date: string | null;
  created_at: string;
  case_events: CaseEvent[] | null;
};

/** Where a case stands: its escalation stage once analysed, otherwise still analysing or failed. */
export type CaseStage = Plan["stage"] | "analysing" | "error";

export type CaseItem = { c: CaseSummary; p: Plan; stage: CaseStage };
