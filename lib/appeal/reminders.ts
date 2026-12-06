import "server-only";
import { log } from "@/lib/infra/log";
import { COMPANY_REPLY_DAYS } from "@/lib/engine/deadlines";
import { complaintHtml, mailEnabled, sendMail } from "@/lib/infra/mailer";
import { isDemoAddress } from "./complaints";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { env } from "@/lib/infra/env";

const siteUrl = () =>
  env().NEXT_PUBLIC_SITE_URL ??
  (env().VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${env().VERCEL_PROJECT_PRODUCTION_URL}`
    : "https://claimback-plum.vercel.app");

/**
 * Daily: families whose complaint to the insurer went out from ClaimBack 14+ days ago, with no reply recorded and
 * no escalation yet, get one email: "No reply? Escalate to IRDAI in one click", linking back to their case.
 * Each complaint is reminded at most once.
 */
export async function sendEscalationReminders(now = Date.now()): Promise<{ checked: number; sent: number }> {
  if (!mailEnabled()) return { checked: 0, sent: 0 };
  const sb = supabaseAdmin();
  const due = new Date(now - COMPANY_REPLY_DAYS * 86_400_000).toISOString();
  const { data: rows } = await sb
    .from("complaints")
    .select("id, case_id, from_name, reply_to, recipient, created_at, cases(insurer, claim_number, case_events(type))")
    .eq("level", "company")
    .eq("status", "sent")
    .is("reminded_at", null)
    .lte("created_at", due)
    .limit(100);
  let sent = 0;
  for (const r of rows ?? []) {
    const c = (Array.isArray(r.cases) ? r.cases[0] : r.cases) as {
      insurer: string | null;
      claim_number: string | null;
      case_events: { type: string }[];
    } | null;
    const moved = (c?.case_events ?? []).some((e) =>
      ["reply_received", "sent_to_irdai", "sent_to_ombudsman"].includes(e.type),
    );
    if (moved || isDemoAddress(r.reply_to)) {
      await sb
        .from("complaints")
        .update({ reminded_at: new Date(now).toISOString() })
        .eq("id", r.id);
      continue;
    }
    const link = `${siteUrl()}/case/${r.case_id}?file=bima_bharosa`;
    const insurer = c?.insurer ?? "your insurer";
    const body = `Hello,

${COMPANY_REPLY_DAYS} days have passed since ClaimBack sent your complaint to ${insurer}${c?.claim_number ? ` about claim ${c.claim_number}` : ""}.

If they have not replied, or you are not happy with their reply, you can now complain to IRDAI, the insurance regulator. It is free.

Open your case and send it in one click:
${link}

(Open the link on the same phone or computer you used before. Your case is saved there.)

If they did reply, open the case and tap "They replied" so we can show your next step.

ClaimBack`;
    try {
      await sendMail({
        fromName: "ClaimBack reminders",
        to: [r.reply_to],
        replyTo: r.reply_to,
        subject: `No reply from ${insurer}? You can escalate to IRDAI now`,
        text: body,
        html: complaintHtml({
          intro: "A reminder from ClaimBack about your health insurance complaint.",
          body,
          footer: "You get this once, because you sent a complaint with ClaimBack.",
        }),
        idempotencyKey: `remind:${r.id}`,
      });
      await sb
        .from("complaints")
        .update({ reminded_at: new Date(now).toISOString() })
        .eq("id", r.id);
      sent++;
    } catch (e) {
      log.warn("reminder failed", { complaint: r.id, reason: (e as Error).message.slice(0, 160) });
    }
  }
  return { checked: rows?.length ?? 0, sent };
}
