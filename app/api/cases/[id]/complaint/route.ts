import { NextResponse, type NextRequest } from "next/server";
import { complaintSubject, EVENT_FOR, recipientFor, type Recipient } from "@/lib/appeal/complaints";
import {
  ComplaintPayloadZ,
  type ComplaintPayload,
  letterAttachment,
  MAX_COMPLAINTS_PER_CASE,
  ombudsmanFormAttachment,
  readAttachments,
  recordComplaint,
  sendComplaint,
  willEmail,
} from "@/lib/appeal/file-complaint";
import { plan } from "@/lib/engine/deadlines";
import { caseRef, todayIST } from "@/lib/format";
import { must } from "@/lib/infra/db";
import { authorize, err, invalid, limited, parseJsonOrNull } from "@/lib/infra/api";
import { logger, requestId } from "@/lib/infra/log";
import { mailEnabled, type Attachment } from "@/lib/infra/mailer";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { Tables } from "@/lib/supabase/database.types";
import { toCaseEvents } from "@/lib/types";
import { loadCase } from "@/lib/view/load-case";

export const maxDuration = 60;

const CASE_FIELDS =
  "id, status, insurer, grievance_email, claim_number, policy_number, rejection_date, disputed_amount, created_at, is_sample";

type Fail = { res: Response };
type CaseRow = Pick<
  Tables<"cases">,
  | "id"
  | "status"
  | "insurer"
  | "grievance_email"
  | "claim_number"
  | "policy_number"
  | "rejection_date"
  | "disputed_amount"
  | "created_at"
  | "is_sample"
>;

/** The JSON payload (validated) and the family's papers (typed by their bytes). */
async function readRequest(req: NextRequest): Promise<{ p: ComplaintPayload; papers: Attachment[] } | Fail> {
  const form = await req.formData().catch(() => null);
  if (!form) return { res: err(400, "invalid") };
  const parsed = ComplaintPayloadZ.safeParse(parseJsonOrNull(form.get("payload")?.toString() ?? null));
  if (!parsed.success) return { res: invalid(parsed.error) };
  const papers = await readAttachments(form.getAll("files"));
  if (!Array.isArray(papers)) return { res: err(papers.status, papers.error) };
  return { p: parsed.data, papers };
}

/** The case, where the complaint goes, and whether it may go now (state, email, per-case cap, rate limits, address). */
async function checkCanSend(
  req: NextRequest,
  id: string,
  userId: string,
  p: ComplaintPayload,
  rid: string,
): Promise<{ c: CaseRow; to: Recipient } | Fail> {
  const sb = supabaseAdmin();
  const { data: c } = await sb.from("cases").select(CASE_FIELDS).eq("id", id).single();
  if (!c || c.is_sample) return { res: err(404, "not_found") };
  if (c.status !== "done") return { res: err(409, "not_ready") };
  const to = recipientFor(p.level, c, p.office);
  if ("error" in to) return { res: err(400, to.error) };
  if (!to.demo && !mailEnabled()) return { res: err(503, "mail_off") };
  const { count } = await sb.from("complaints").select("id", { count: "exact", head: true }).eq("case_id", id);
  if ((count ?? 0) >= MAX_COMPLAINTS_PER_CASE) return { res: err(429, "case_limit") };
  const over = await limited(req, { ip: "ip_complaint", user: "complaint", userId, rid });
  if (over) return over;
  if (p.level === "ombudsman" && (p.address?.length ?? 0) < 10) return { res: err(400, "address_required") };
  return { c, to };
}

/** The filled Ombudsman form and the letter as a PDF go first, then the family's papers. */
async function buildAttachments(id: string, p: ComplaintPayload, papers: Attachment[], to: Recipient, ref: string) {
  const attachments = [...papers];
  const view = p.level === "ombudsman" ? await loadCase(id, "en") : null;
  if (view) attachments.unshift(await ombudsmanFormAttachment(view, p, to.office ?? null));
  const letter = p.attachLetterPdf ? await letterAttachment(p.body, ref) : null;
  if (letter) attachments.unshift(letter);
  return attachments;
}

/** Records the step on the tracker and returns all events with the next deadline. */
async function moveTrackerOn(id: string, p: ComplaintPayload, c: CaseRow) {
  const sb = supabaseAdmin();
  must(
    await sb.from("case_events").insert({ case_id: id, type: EVENT_FOR[p.level], happened_on: todayIST() }),
    "save event",
  );
  const { data } = await sb.from("case_events").select("type, happened_on").eq("case_id", id).order("happened_on");
  const events = toCaseEvents(data);
  return { events, plan: plan({ rejectionDate: c.rejection_date, events, disputed: c.disputed_amount }) };
}

/**
 * Files a complaint directly from ClaimBack: emails the letter to the insurer's grievance officer, IRDAI or an
 * Ombudsman office, with the family as reply-to and in copy, then records it and moves the deadline tracker on.
 * Recipients are fixed by level (lib/appeal/complaints.ts); the demo insurer is never really emailed.
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/cases/[id]/complaint">) {
  const rid = requestId(req.headers);
  const log = logger(rid, "complaint");
  const { id } = await ctx.params;
  const auth = await authorize(req, { caseId: id });
  if ("res" in auth) return auth.res;
  const request = await readRequest(req);
  if ("res" in request) return request.res;
  const { p, papers } = request;
  const allowed = await checkCanSend(req, id, auth.user.id, p, rid);
  if ("res" in allowed) return allowed.res;
  const { c, to } = allowed;

  const ref = caseRef(c.id, c.created_at);
  const subject = p.subject?.trim() || complaintSubject(p.level, c);
  const attachments = await buildAttachments(id, p, papers, to, ref);
  const idempotencyKey = `${id}:${p.level}:${Buffer.from(p.body).length}:${todayIST()}`;
  const outcome = await sendComplaint({ to, p, subject, ref, attachments, idempotencyKey });
  if (outcome.failure) log.error("send failed", { level: p.level, reason: outcome.failure });
  const { data: row, error: saveError } = await recordComplaint({ caseId: id, to, p, subject, attachments, outcome });
  if (saveError) log.error("save failed", { reason: saveError.message });
  if (outcome.status === "failed")
    return err(502, outcome.failure === "email_busy" ? "email_busy" : "send_failed", { rid });

  const tracker = await moveTrackerOn(id, p, c);
  log.info("complaint filed", { level: p.level, status: outcome.status, attachments: attachments.length });
  return NextResponse.json(
    {
      id: row?.id ?? null,
      status: outcome.status,
      to: to.to,
      label: to.label,
      subject,
      sentAt: row?.created_at ?? new Date().toISOString(),
      copyTo: willEmail(to, p.email) ? p.email : null,
      ...tracker,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
