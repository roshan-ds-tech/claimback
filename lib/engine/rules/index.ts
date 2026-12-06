import type { Finding, Strength, Verdict } from "@/lib/types";
import { coverMonths, evidenceQuote, type Rule, type RuleCtx, type RuleInput } from "./context";
import { r1FiveYear, r1NoFraud, r2PedCap, r3Accident, r4Unrelated } from "./medical";
import { r5RoomRent } from "./deductions";
import { r6MissingDocs, r7AskWhy, r7Vague, r8Exclusion, r0PolicySupports } from "./grounds";
export { coverMonths, type RuleInput } from "./context";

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

/** Unpaid portion of the claim in rupees. */
export function disputedAmount(claimed: number | null, approved: number | null): number | null {
  if (claimed === null) return null;
  return Math.max(0, claimed - (approved ?? 0));
}
