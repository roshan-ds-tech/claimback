/**
 * Hide personal numbers before anything is saved.
 * - Aadhaar-like: 12 digits, optionally grouped 4-4-4 → keep the last 4.
 * - Indian phone numbers (+91 / 0 prefix, 10 digits starting 6–9) → keep the last 2.
 * - Emails, except the insurer's grievance contact (passed in `keepEmails`).
 */
const AADHAAR = /(?<!\d)(\d{4})[\s-]?(\d{4})[\s-]?(\d{4})(?!\d)/g;
const PHONE = /(?<![\d])(?:\+?91[\s-]?|0)?([6-9]\d{4})[\s-]?(\d{3})(\d{2})(?![\d])/g;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
// Toll-free and service numbers (e.g. 1800 4254 732, 155255) are public, so they are not masked.

export function maskText(input: string, keepEmails: string[] = []): string {
  if (!input) return input;
  const keep = new Set(keepEmails.filter(Boolean).map((e) => e.toLowerCase()));
  return input
    .replace(AADHAAR, (_m, _a, _b, c: string) => `XXXX XXXX ${c}`)
    .replace(PHONE, (_m, _a, _b, last: string) => `XXXXXXXX${last}`)
    .replace(EMAIL, (e) => (keep.has(e.toLowerCase()) ? e : "[email hidden]"));
}

/** Deep-mask every string in a JSON-like value. */
export function maskDeep<T>(value: T, keepEmails: string[] = []): T {
  if (typeof value === "string") return maskText(value, keepEmails) as T;
  if (Array.isArray(value)) return value.map((v) => maskDeep(v, keepEmails)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) out[k] = maskDeep(v, keepEmails);
    return out as T;
  }
  return value;
}
