/** Tiny structured logger: one JSON line per event, with a request id. No personal data goes in here. */
type Level = "info" | "warn" | "error";

export function requestId(h?: Headers | null): string {
  return h?.get("x-vercel-id")?.split("::").pop() ?? h?.get("x-request-id") ?? Math.random().toString(36).slice(2, 10);
}

export function logger(rid: string, route: string) {
  const t0 = Date.now();
  const write = (level: Level, msg: string, extra: Record<string, unknown> = {}) => {
    const line = JSON.stringify({ level, rid, route, msg, ms: Date.now() - t0, ...extra });
    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);
  };
  return {
    info: (m: string, e?: Record<string, unknown>) => write("info", m, e),
    warn: (m: string, e?: Record<string, unknown>) => write("warn", m, e),
    error: (m: string, e?: Record<string, unknown>) => write("error", m, e),
  };
}

export function errMessage(e: unknown): string {
  return e instanceof Error ? e.message.slice(0, 300) : String(e).slice(0, 300);
}
