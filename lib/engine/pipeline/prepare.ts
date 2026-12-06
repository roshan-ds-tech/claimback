import { maskDeep, maskText } from "@/lib/infra/mask";
import type { ExtractResult } from "@/lib/gemini";

/** Personal numbers masked (the insurer's grievance email is kept); amounts the family typed win over what was read. */
export function prepareFacts(
  ex: ExtractResult,
  typed: { claimed_amount: number | null; approved_amount: number | null },
) {
  const keep = [ex.extracted.grievance_contact.email ?? ""];
  const x = maskDeep(ex.extracted, keep);
  const pages = ex.pages.map((p) => ({ ...p, text: maskText(p.text, keep) }));
  if (typed.claimed_amount !== null) x.claimed_amount = Number(typed.claimed_amount);
  if (typed.approved_amount !== null) x.approved_amount = Number(typed.approved_amount);
  return { x, pages };
}
