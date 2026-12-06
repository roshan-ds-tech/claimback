/** Labels and number formats for the admin dashboard. Pure, so they're unit tested directly. */
import { VERDICT_SHORT } from "@/lib/content/labels";
import { inr } from "@/lib/format";

export const REASON_LABEL: Record<string, string> = {
  non_disclosure: "Non-disclosure",
  ped_waiting: "Pre-existing disease waiting",
  initial_waiting: "Initial waiting period",
  exclusion: "Policy exclusion",
  room_rent_proportionate: "Room rent / proportionate cut",
  non_payable_items: "Non-payable items",
  missing_documents: "Missing documents",
  not_medically_necessary: "Not medically necessary",
  other: "Other / unclear",
};
export const LANG_LABEL: Record<string, string> = { en: "English", kn: "Kannada", hi: "Hindi" };
/** Verdict names, as shown everywhere a short label fits. */
export const VERDICT_LABEL: Record<string, string> = VERDICT_SHORT;
export const ERROR_LABEL: Record<string, string> = {
  unreadable: "Unreadable upload",
  busy: "AI busy (circuit open)",
  failed: "Pipeline failure",
};
export const FUNNEL_LABEL: Record<string, string> = {
  created: "Cases started",
  analysed: "Analysed",
  letters: "Letter written",
  sent: "Complaint sent to insurer",
  escalated: "Escalated to IRDAI / Ombudsman",
};
export const LEVEL_LABEL: Record<string, string> = {
  company: "Insurance company",
  bima_bharosa: "IRDAI",
  ombudsman: "Insurance Ombudsman",
};

export const pct = (x: number) => `${Math.round(x * 100)}%`;
export const secs = (ms: number) => (ms ? `${(ms / 1000).toFixed(1)}s` : "—");
/** ₹ in crore or lakh once the number is big enough to need it. */
export const compactInr = (n: number) =>
  n >= 1e7 ? `₹${(n / 1e7).toFixed(2)} Cr` : n >= 1e5 ? `₹${(n / 1e5).toFixed(1)} L` : inr(n);

export function ago(iso: string, now = Date.now()) {
  const m = Math.round((now - Date.parse(iso)) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
}

/** Google's Core Web Vitals thresholds: good up to the first number, poor above the second. */
export const VITAL_LIMITS: Record<string, [number, number]> = {
  LCP: [2500, 4000],
  INP: [200, 500],
  CLS: [0.1, 0.25],
  FCP: [1800, 3000],
  TTFB: [800, 1800],
};
export const fmtVital = (name: string, v: number) =>
  name === "CLS" ? v.toFixed(2) : v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`;
export function vitalState(name: string, p75: number, samples: number): "none" | "good" | "ni" | "poor" {
  const [good, poor] = VITAL_LIMITS[name];
  return !samples ? "none" : p75 <= good ? "good" : p75 <= poor ? "ni" : "poor";
}

/** A period-over-period change as shown on a KPI card. */
export function deltaText(
  v: number | null,
  pts = false,
  invert = false,
): { text: string; tone: "flat" | "good" | "bad"; up?: boolean } {
  if (v === null) return { text: "New this period", tone: "flat" };
  if (!Number.isFinite(v) || Math.abs(v) < 0.005) return { text: "No change", tone: "flat" };
  const up = v > 0;
  const good = invert ? !up : up;
  return { text: `${up ? "+" : ""}${Math.round(v * 100)}${pts ? " pts" : "%"}`, tone: good ? "good" : "bad", up };
}
