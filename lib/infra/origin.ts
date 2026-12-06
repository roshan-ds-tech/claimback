/** CSRF guard: a data-changing request must come from this site's own origin. */
export function isSameOrigin(h: { get(name: string): string | null }): boolean {
  const origin = h.get("origin");
  if (!origin) return h.get("sec-fetch-site") === "same-origin";
  try {
    return new URL(origin).host === (h.get("x-forwarded-host") ?? h.get("host"));
  } catch {
    return false;
  }
}
