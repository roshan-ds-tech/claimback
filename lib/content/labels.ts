import type { DocKind, Verdict } from "@/lib/types";

/** Short verdict names for compact places: the admin dashboard, test-kit filters and scoreboard. */
export const VERDICT_SHORT: Record<Verdict, string> = {
  strong: "Strong",
  worth: "Worth appealing",
  valid: "Looks valid",
};

/** Each document's name, as the Ask panel cites it ("Your policy, page 4"). */
export const DOC_LABEL: Record<DocKind, string> = {
  letter: "Rejection letter",
  policy: "Your policy",
  discharge: "Discharge summary",
  bill: "Hospital bill",
};

/** Each document's name inside an appeal letter, where the reader is the insurer ("(Policy, p. 4)"). */
export const DOC_CITATION: Record<DocKind, string> = {
  letter: "Your letter",
  policy: "Policy",
  discharge: "Discharge summary",
  bill: "Hospital bill",
};
