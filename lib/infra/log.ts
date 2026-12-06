/** Tiny structured logger: one JSON line per event, with a request id. No personal data goes in here. */
type Level = "info" | "warn" | "error";

export function requestId(h?: Headers | null): string {
  return h?.get("x-vercel-id")?.split("::").pop() ?? h?.get("x-request-id") ?? Math.random().toString(36).slice(2, 10);
}

type Fields = Record<string, unknown>;

/** Writes one JSON line at the right console level. */
function write(level: Level, msg: string, fields: Fields) {
  const line = JSON.stringify({ level, msg, ...fields });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

const at = (base: () => Fields) => ({
  info: (msg: string, extra: Fields = {}) => write("info", msg, { ...base(), ...extra }),
  warn: (msg: string, extra: Fields = {}) => write("warn", msg, { ...base(), ...extra }),
  error: (msg: string, extra: Fields = {}) => write("error", msg, { ...base(), ...extra }),
});

/** For one request: every line carries the request id, the route and the time since the request started. */
export function logger(rid: string, route: string) {
  const t0 = Date.now();
  return at(() => ({ rid, route, ms: Date.now() - t0 }));
}

/** For code outside a request (circuit breakers, the Gemini client, background jobs): the same JSON lines, no request id. */
export const log = at(() => ({}));

export function errMessage(e: unknown): string {
  return e instanceof Error ? e.message.slice(0, 300) : String(e).slice(0, 300);
}
