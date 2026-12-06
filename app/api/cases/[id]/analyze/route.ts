import type { NextRequest } from "next/server";
import { analyzeCase, UnreadableError } from "@/lib/engine/pipeline";
import { BUSY_RETRY_SECONDS, geminiCircuitOpen, isGeminiBusy } from "@/lib/gemini";
import { authorize, claimForAnalysis, err, limited } from "@/lib/infra/api";
import { features } from "@/lib/infra/env";
import { errMessage, logger, requestId } from "@/lib/infra/log";
import { eventStream } from "@/lib/infra/sse";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const maxDuration = 300;

/** What the checker shows when an analysis stops: a bad photo, a busy AI, or our failure. */
const failureCode = (e: unknown) => (e instanceof UnreadableError ? "unreadable" : isGeminiBusy(e) ? "busy" : "failed");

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
  const auth = await authorize(req, { caseId: id });
  if ("res" in auth) return auth.res;
  if (!features().gemini) return err(503, "reader_off", { rid });
  // Gemini's circuit is open: say "busy, try in a minute" now, before using up the user's hourly quota.
  if (geminiCircuitOpen()) return err(503, "busy", { rid, retryAfter: BUSY_RETRY_SECONDS });
  const over = await limited(req, { ip: "ip_analyze", user: "analyze", userId: auth.user.id, rid });
  if (over) return over.res;
  if (!(await claimForAnalysis(auth.user.id, id))) return err(409, "already_running_or_done", { rid });

  return eventStream(rid, async (send) => {
    try {
      const { verdict } = await analyzeCase(id, (stage, extra) => send(stage, extra));
      log.info("done", { verdict });
    } catch (e) {
      const code = failureCode(e);
      log.error("failed", { code, reason: errMessage(e) });
      const saved = await supabaseAdmin().from("cases").update({ status: "error", error: code }).eq("id", id);
      if (saved.error) log.error("status not saved", { reason: saved.error.message }); // cleanup marks it failed later
      send("error", { code });
    }
  });
}
