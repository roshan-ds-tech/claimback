/** Only our passwordless email actions are accepted by the confirmation endpoint. */
export function emailAction(value: unknown): "email" | "email_change" | null {
  return value === "email" || value === "email_change" ? value : null;
}
export const validHandoff = (value: unknown): value is string =>
  typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
/** Fixed destination: auth links cannot redirect to another site or arbitrary path. */
export const casesDestination = (failed = false) => (failed ? "/cases?auth=failed" : "/cases?auth=success");
