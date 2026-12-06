import { inr } from "@/lib/format";
import type { Finding } from "@/lib/types";
import { finding, clauseQuote, evidenceQuote, type Rule } from "./context";

/**
 * R5 · Room-rent cut on everything, and a lower room limit than the schedule allows.
 * Kept at "check": the IRDAI Health Master Circular (29 May 2024) wording was not confirmed in time.
 */
export const r5RoomRent: Rule = ({ facts, reasonType, clauses, letterQ }) => {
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
