/** ₹1,85,000 — Indian digit grouping. */
export function inr(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

/** Parse "2,10,000", "₹ 45000", "45,000.00" → 45000. Returns null for empty or junk. */
export function parseRupees(s: string | null | undefined): number | null {
  if (s === null || s === undefined) return null;
  const clean = String(s)
    .replace(/[₹,\s]/g, "")
    .replace(/^rs\.?/i, "");
  if (clean === "") return null;
  const n = Number(clean);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** ISO → "5 Dec 2026", in UTC so server and browser agree. */
export function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso.length === 10 ? iso + "T00:00:00Z" : iso);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return isoDay(d);
}

export function addMonths(iso: string, months: number): string {
  const d = new Date(iso + "T00:00:00Z");
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return isoDay(d);
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.parse(fromIso.slice(0, 10) + "T00:00:00Z");
  const b = Date.parse(toIso.slice(0, 10) + "T00:00:00Z");
  return Math.round((b - a) / 86_400_000);
}

/** Whole months between two ISO dates (floor). */
export function monthsBetween(fromIso: string, toIso: string): number {
  const a = new Date(fromIso + "T00:00:00Z");
  const b = new Date(toIso + "T00:00:00Z");
  let m = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
  if (b.getUTCDate() < a.getUTCDate()) m -= 1;
  return m;
}

export function caseRef(id: string, createdAt: string): string {
  const d = new Date(createdAt);
  const yy = String(d.getUTCFullYear()).slice(2);
  const mm = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `CB-${yy}${mm}-${id
    .replace(/[^0-9a-z]/gi, "")
    .slice(0, 4)
    .toUpperCase()}`;
}

/** India Standard Time is UTC+5:30, all year. */
const IST_OFFSET_MS = 5.5 * 3_600_000;
/** The calendar day (YYYY-MM-DD) in India for a timestamp. */
export const istDay = (t: number) => new Date(t + IST_OFFSET_MS).toISOString().slice(0, 10);
/** Today's date in India (YYYY-MM-DD). */
export const todayIST = () => istDay(Date.now());
