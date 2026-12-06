import { NextResponse, type NextRequest } from "next/server";
import { sendEscalationReminders } from "@/lib/appeal/reminders";
import { err } from "@/lib/infra/api";
import { errMessage, log } from "@/lib/infra/log";
import { deleteExpiredCases, failStuckAnalyses, pruneTelemetry, removeStaleUploads } from "@/lib/infra/cleanup";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { env } from "@/lib/infra/env";

/** Daily (Vercel Cron): tidy storage and old data, then send escalation reminders. Needs the cron secret. */
export async function GET(req: NextRequest) {
  const secret = env().CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return err(401, "unauthorized");
  const sb = supabaseAdmin();
  const filesRemoved = await removeStaleUploads(sb);
  const casesRemoved = await deleteExpiredCases(sb);
  await failStuckAnalyses(sb);
  await pruneTelemetry(sb);
  const reminders = await sendEscalationReminders().catch((e: unknown) => {
    log.error("reminders failed", { reason: errMessage(e) });
    return { checked: 0, sent: 0 };
  });
  return NextResponse.json({ files_removed: filesRemoved, cases_removed: casesRemoved, reminders });
}
