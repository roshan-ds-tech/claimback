import { fmt, type Dict } from "./dict";

/** Display a known status in the current language, preserving provider identifiers. */
export function label(labels: Record<string, string>, key: string): string {
  return labels[key] ?? key;
}

/** Relative timestamps use translated whole phrases. */
export function relativeTime(iso: string, d: Dict, now = Date.now()): string {
  const minutes = Math.round((now - Date.parse(iso)) / 60_000);
  if (minutes < 1) return d.pageCopy.relativeNow;
  if (minutes < 60) return fmt(d.pageCopy.relativeMinutes, { n: minutes });
  const hours = Math.round(minutes / 60);
  return hours < 24
    ? fmt(d.pageCopy.relativeHours, { n: hours })
    : fmt(d.pageCopy.relativeDays, { n: Math.round(hours / 24) });
}
