/** Keeps proxies from closing a stream that is quiet while the AI works. */
const PING_MS = 15_000;

export type Send = (event: string, data?: Record<string, unknown>) => void;

/**
 * A server-sent-events response. `work` sends events while it runs; if the browser goes away, `work` still
 * finishes (later events are dropped), so the outcome is never lost half-way.
 */
export function eventStream(rid: string, work: (send: Send) => Promise<void>): Response {
  const enc = new TextEncoder();
  let closed = false;
  const stream = new ReadableStream({
    async start(controller) {
      const send: Send = (event, data = {}) => {
        if (closed) return;
        try {
          controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify({ ...data, rid })}\n\n`));
        } catch {
          closed = true; // the client went away
        }
      };
      const ping = setInterval(() => send("ping"), PING_MS);
      try {
        await work(send);
      } finally {
        clearInterval(ping);
        if (!closed) {
          closed = true;
          try {
            controller.close();
          } catch {
            // already closed by the runtime
          }
        }
      }
    },
    cancel() {
      closed = true;
    },
  });
  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-store, no-transform",
      connection: "keep-alive",
      "x-request-id": rid,
    },
  });
}
