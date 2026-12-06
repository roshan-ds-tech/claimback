/**
 * Our reason classifier: k-nearest neighbours (k = 5, cosine) over gte-small embeddings of labelled examples.
 * Majority vote picks the type; mean similarity of the winning votes is the confidence.
 */
import { REASON_TYPES, type ReasonType } from "@/lib/types";

export type Neighbour = { reason_type: string; similarity: number };
export type Classification = { type: ReasonType; confidence: number; method: "knn" | "keywords" };

export function vote(neighbours: Neighbour[]): Classification | null {
  const valid = neighbours.filter((n) => (REASON_TYPES as readonly string[]).includes(n.reason_type));
  if (!valid.length) return null;
  const tally = new Map<ReasonType, { n: number; sum: number }>();
  for (const nb of valid) {
    const t = nb.reason_type as ReasonType;
    const cur = tally.get(t) ?? { n: 0, sum: 0 };
    tally.set(t, { n: cur.n + 1, sum: cur.sum + nb.similarity });
  }
  // Majority first; ties broken by total similarity.
  const [type, s] = [...tally.entries()].sort((a, b) => b[1].n - a[1].n || b[1].sum - a[1].sum)[0];
  return { type, confidence: Math.round((s.sum / s.n) * 1000) / 1000, method: "knn" };
}

/** Last-resort classifier when no embedding model is reachable. Deterministic. */
const KEYWORDS: [ReasonType, RegExp][] = [
  ["room_rent_proportionate", /room\s*rent|proportionate|proportional|room category|capping/i],
  ["non_disclosure", /non[-\s]?disclos|not disclos|conceal|suppress|misrepresent|did not declare|failed to disclose/i],
  ["ped_waiting", /pre[-\s]?existing|\bPED\b/i],
  ["initial_waiting", /initial waiting|first 30 days|thirty days|specific (disease )?waiting|waiting period/i],
  ["exclusion", /exclu|cosmetic|aesthetic|not covered under/i],
  ["non_payable_items", /non[-\s]?payable|consumable|non[-\s]?medical/i],
  ["missing_documents", /document|not submitted|not received|reminder|for want of/i],
  ["not_medically_necessary", /medically necessary|outpatient|OPD|investigation only|observation|not justified/i],
];

export function keywordClassify(text: string): Classification {
  for (const [type, re] of KEYWORDS) if (re.test(text)) return { type, confidence: 0.5, method: "keywords" };
  return { type: "other", confidence: 0.3, method: "keywords" };
}

/** Our classifier wins on disagreement; the case is then marked "please check". */
export function reconcile(ours: Classification, gemini: ReasonType | null): { type: ReasonType; agrees: boolean } {
  if (!gemini) return { type: ours.type, agrees: true };
  return { type: ours.type, agrees: ours.type === gemini };
}
