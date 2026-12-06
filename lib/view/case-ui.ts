/** Pure helpers behind the result page: no React, no browser APIs, so they're unit tested directly. */
import { LINKS } from "@/lib/content/links";
import type { CaseEvent, CaseView, Level, Verdict } from "@/lib/types";

const LEVELS: readonly Level[] = ["company", "bima_bharosa", "ombudsman"];
export const isLevel = (v: unknown): v is Level => typeof v === "string" && (LEVELS as readonly string[]).includes(v);

/** Reminder emails link to /case/<id>?file=bima_bharosa: the complaint level to open, if the link names one. */
export const fileLevelFromSearch = (search: string): Level | null => {
  const v = new URLSearchParams(search).get("file");
  return isLevel(v) ? v : null;
};

/** Tracker events saved in this browser for a sample case; anything malformed counts as none. */
export function parseStoredEvents(raw: string | null): CaseEvent[] | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) &&
      v.length &&
      v.every((e) => e && typeof e.type === "string" && typeof e.happened_on === "string")
      ? v
      : null;
  } catch {
    return null;
  }
}

/** Claimed / paid / cut, and the paid share for the receipt bar. */
export function money(view: Pick<CaseView, "claimed_amount" | "approved_amount" | "disputed_amount">) {
  const claimed = view.claimed_amount ?? 0;
  const paid = view.approved_amount ?? 0;
  const cut = view.disputed_amount ?? Math.max(0, claimed - paid);
  const paidPct = claimed > 0 ? (paid / claimed) * 100 : 0;
  return { claimed, paid, cut, paidPct };
}

/** Which documents to attach: the renewal history only for the 5-year rule, a doctor's note when necessity is disputed. */
export type DocItem = "letter" | "policy" | "renewals" | "discharge" | "bill" | "id" | "doctor";
export function docsChecklistKeys(view: Pick<CaseView, "findings" | "reason_type">, verdict: Verdict): DocItem[] {
  return [
    "letter",
    "policy",
    ...(view.findings.some((f) => f.key === "five_year") ? ["renewals"] : []),
    "discharge",
    "bill",
    "id",
    ...(verdict === "valid" || view.reason_type === "not_medically_necessary" ? ["doctor"] : []),
  ] as DocItem[];
}

/** Where a letter at this level is emailed (none for the Ombudsman, which uses its own form). */
export function recipientEmail(level: Level, grievanceEmail: string | null): string | null {
  if (level === "company") return grievanceEmail;
  if (level === "bima_bharosa") return LINKS.bimaBharosa.email;
  return null;
}

export function mailtoLink(level: Level, grievanceEmail: string | null, claimNumber: string | null, body: string) {
  const subject = `Appeal: claim ${claimNumber ?? ""}`.trim();
  return `mailto:${recipientEmail(level, grievanceEmail) ?? ""}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Our PDF font covers Latin and ₹ only; Kannada/Hindi letters are printed by the browser, which shapes them correctly. */
export const needsBrowserPrint = (body: string) => /[^\u0000-\u024f\u2000-\u20cf\u20b9]/.test(body);

export const letterFileName = (claimNumber: string | null) =>
  `claimback-letter-${claimNumber?.replace(/\W+/g, "-") ?? "appeal"}.pdf`;
