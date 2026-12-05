import type { NextRequest } from "next/server";
import { claimForAnalysis, err, guard, withinIpLimit, withinRateLimit } from "@/lib/api";
import { CircuitOpenError } from "@/lib/breaker";
import { features } from "@/lib/env";
import { geminiCircuitOpen } from "@/lib/gemini";
import { errMessage, logger, requestId } from "@/lib/log";
import { analyzeCase, UnreadableError } from "@/lib/pipeline";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const maxDuration = 300;

/**
 * Runs Extract → Classify → Clause search → Rules → Verdict → Explain, streaming stage events (SSE).
 * The run is claimed atomically, so a double click or a retry can never start a second analysis.
 * If the browser disconnects, the analysis still finishes and the status column records the outcome.
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/cases/[id]/analyze">) {
  const rid = requestId(req.headers);
  const log = logger(rid, "analyze");
  const { id } = await ctx.params;
  if (!features().serverDb) return err(503, "backend_off", { rid });
  const g = await guard(req, id);
  if ("res" in g) return g.res;
  if (!features().gemini) return err(503, "reader_off", { rid });
  // Gemini's circuit is open: say "busy, try in a minute" now, before using up the user's hourly quota.
  if (geminiCircuitOpen()) return err(503, "busy", { rid, retryAfter: 30 });
  if (!(await withinIpLimit(req, "ip_analyze")) || !(await withinRateLimit(g.user.id, "analyze"))) return err(429, "rate_limited", { rid });
  if (!(await claimForAnalysis(g.user.id, id))) return err(409, "already_running_or_done", { rid });

  const enc = new TextEncoder();
  let closed = false;
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: Record<string, unknown> = {}) => {
        if (closed) return;
        try {
          controller.enqueue(enc.encode(`event: ${event}\ndata: ${JSON.stringify({ ...data, rid })}\n\n`));
        } catch {
          closed = true; // client went away; keep working, the status column carries the result
        }
      };
      const ping = setInterval(() => send("ping"), 15_000); // keeps proxies from closing an idle stream
      try {
        const { verdict } = await analyzeCase(id, (stage, extra) => send(stage, extra ?? {}));
        log.info("done", { verdict });
      } catch (e) {
        // Out of AI quota (429) or circuit open: "busy, try again in a minute" rather than a generic failure.
        const quota = (e as { status?: number; code?: number })?.status === 429 || /\b429\b|quota/i.test(errMessage(e));
        const code = e instanceof UnreadableError ? "unreadable" : e instanceof CircuitOpenError || quota ? "busy" : "failed";
        log.error("failed", { code, reason: errMessage(e) });
        await supabaseAdmin().from("cases").update({ status: "error", error: code }).eq("id", id);
        send("error", { code });
      } finally {
        clearInterval(ping);
        if (!closed) {
          closed = true;
          try { controller.close(); } catch {}
        }
      }
    },
    cancel() {
      closed = true;
    },
  });
  return new Response(stream, { headers: { "content-type": "text/event-stream", "cache-control": "no-store, no-transform", connection: "keep-alive", "x-request-id": rid } });
}
