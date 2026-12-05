import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { err, guard, withinIpLimit, withinRateLimit } from "@/lib/api";
import { CircuitOpenError } from "@/lib/breaker";
import { EVENT_FOR, complaintSubject, isDemoAddress, recipientFor, validEmail } from "@/lib/complaints";
import { caseRef } from "@/lib/format";
import { sniff } from "@/lib/filetype";
import { errMessage, logger, requestId } from "@/lib/log";
import { complaintHtml, mailEnabled, sendMail } from "@/lib/mailer";
import { maskText } from "@/lib/mask";
import { loadCase } from "@/lib/load-case";
import { ombudsmanFormPdf } from "@/lib/ombudsman-form";
import { letterPdf } from "@/lib/pdf";
import { plan } from "@/lib/rules";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { CaseEvent } from "@/lib/types";

export const maxDuration = 60;

const MAX_FILES = 3;
const MAX_ATTACH_BYTES = 3.5 * 1024 * 1024; // the whole request must stay under Vercel's 4.5 MB body limit
const PER_CASE_MAX = 10;

const Payload = z.object({
  level: z.enum(["company", "bima_bharosa", "ombudsman"]),
  office: z.string().max(40).nullish(),
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().max(200).refine(validEmail, "email"),
  phone: z.string().trim().regex(/^[+\d][\d\s-]{7,16}$/).or(z.literal("")).nullish(),
  address: z.string().trim().max(400).nullish(),
  subject: z.string().trim().min(5).max(200).nullish(),
  body: z.string().trim().min(80).max(20_000),
  attachLetterPdf: z.boolean().default(true),
  consent: z.literal(true),
});

const todayIST = () => new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

/**
 * Files a complaint directly from ClaimBack: emails the letter to the insurer's grievance officer, IRDAI or an
 * Ombudsman office, with the family as reply-to and in copy, then records it and moves the deadline tracker on.
 * Recipients are fixed by level (lib/complaints.ts); the demo insurer is never really emailed.
 */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/cases/[id]/complaint">) {
  const rid = requestId(req.headers);
  const log = logger(rid, "complaint");
  const { id } = await ctx.params;
  const g = await guard(req, id);
  if ("res" in g) return g.res;

  const form = await req.formData().catch(() => null);
  if (!form) return err(400, "invalid");
  const parsed = Payload.safeParse(JSON.parse(String(form.get("payload") ?? "null")));
  if (!parsed.success) return err(400, "invalid", { fields: parsed.error.issues.map((i) => i.path.join(".")) });
  const p = parsed.data;

  // Attachments: up to 3 PDFs or photos, typed by their first bytes, never stored.
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_FILES) return err(400, "too_many_files");
  if (files.reduce((n, f) => n + f.size, 0) > MAX_ATTACH_BYTES) return err(413, "files_too_big");
  const attachments: { filename: string; content: Buffer; contentType: string }[] = [];
  for (const f of files) {
    const buf = Buffer.from(await f.arrayBuffer());
    const kind = sniff(buf);
    if (!kind) return err(400, "bad_file_type");
    attachments.push({ filename: `${f.name.replace(/[^\w.\- ]+/g, "_").slice(0, 80) || "document"}`, content: buf, contentType: kind.mime });
  }

  const sb = supabaseAdmin();
  const { data: c } = await sb
    .from("cases")
    .select("id, status, insurer, grievance_email, claim_number, policy_number, rejection_date, disputed_amount, created_at, is_sample")
    .eq("id", id)
    .single();
  if (!c || c.is_sample) return err(404, "not_found");
  if (c.status !== "done") return err(409, "not_ready");

  const to = recipientFor(p.level, c, p.office);
  if ("error" in to) return err(400, to.error);

  if (!to.demo && !mailEnabled()) return err(503, "mail_off");
  const { count } = await sb.from("complaints").select("id", { count: "exact", head: true }).eq("case_id", id);
  if ((count ?? 0) >= PER_CASE_MAX) return err(429, "case_limit");
  if (!(await withinIpLimit(req, "ip_complaint")) || !(await withinRateLimit(g.user.id, "complaint"))) return err(429, "rate_limited", { rid });

  const ref = caseRef(c.id, c.created_at);
  const subject = p.subject?.trim() || complaintSubject(p.level, c);
  const latinOnly = !/[^\u0000-ɏ -⃏₹]/.test(p.body);
  if (p.level === "ombudsman") {
    // The Ombudsman needs the complainant's postal address and the complaint in its format: we fill the form in.
    if (!p.address || p.address.length < 10) return err(400, "address_required");
    const v = await loadCase(id, "en");
    if (v) {
      const sent = v.events.find((e) => e.type === "sent_to_company")?.happened_on ?? null;
      attachments.unshift({ filename: "ombudsman-complaint-form.pdf", content: Buffer.from(await ombudsmanFormPdf(v, { name: p.name, email: p.email, phone: p.phone, address: p.address }, to.office ?? null, sent)), contentType: "application/pdf" });
    }
  }
  if (p.attachLetterPdf && latinOnly) attachments.unshift({ filename: `complaint-${ref}.pdf`, content: Buffer.from(await letterPdf(p.body)), contentType: "application/pdf" });

  const contact = [p.email, p.phone].filter(Boolean).join(" · ");
  const intro = `This complaint is sent by ${p.name} (${contact}) using ClaimBack. Please reply directly to ${p.email}.`;
  const footer = `ClaimBack reference ${ref}. ClaimBack is a free tool that helps policyholders write and send their complaint; it is not a party to the claim.`;
  const text = `${intro}\n\n${p.body}\n\n--\n${footer}`;

  let status: "sent" | "demo" | "failed" = "demo";
  let providerId: string | null = null;
  let failure: string | null = null;
  // Demo case typed with a placeholder address (e.g. judge@example.com): record only, send nothing.
  if (mailEnabled() && !(to.demo && isDemoAddress(p.email))) {
    try {
      // Demo insurer: only the family's copy is sent, clearly marked as a demo.
      const demoNote = to.demo ? `[DEMO — not sent to ${to.to}] ` : "";
      const r = await sendMail({
        fromName: p.name,
        to: to.demo ? [p.email] : [to.to],
        cc: to.demo ? undefined : [p.email],
        replyTo: p.email,
        subject: demoNote + subject,
        text: to.demo ? `${demoNote}This is what ClaimBack would send to ${to.label} <${to.to}>.\n\n${text}` : text,
        html: complaintHtml({ intro: to.demo ? `${demoNote}This is what ClaimBack would send to ${to.label}. ${intro}` : intro, body: p.body, footer }),
        attachments,
        idempotencyKey: `${id}:${p.level}:${Buffer.from(p.body).length}:${todayIST()}`,
      });
      providerId = r.id;
      status = to.demo ? "demo" : "sent";
    } catch (e) {
      failure = e instanceof CircuitOpenError ? "email_busy" : errMessage(e);
      status = "failed";
      log.error("send failed", { level: p.level, reason: failure });
    }
  }

  const keep = [to.to, p.email];
  const { data: row, error: insErr } = await sb
    .from("complaints")
    .insert({
      case_id: id,
      level: p.level,
      recipient: to.to,
      office: to.office ?? null,
      from_name: maskText(p.name, keep),
      reply_to: p.email,
      subject,
      body: maskText(p.body, keep),
      attachments: attachments.map((a) => ({ name: a.filename, type: a.contentType, bytes: a.content.length })),
      status,
      provider_id: providerId,
      error: failure,
    })
    .select("id, created_at")
    .single();
  if (insErr) log.error("save failed", { reason: insErr.message });
  if (status === "failed") return err(502, failure === "email_busy" ? "email_busy" : "send_failed", { rid });

  await sb.from("case_events").insert({ case_id: id, type: EVENT_FOR[p.level], happened_on: todayIST() });
  const { data: events } = await sb.from("case_events").select("type, happened_on").eq("case_id", id).order("happened_on");
  const evs = (events ?? []) as CaseEvent[];
  log.info("complaint filed", { level: p.level, status, attachments: attachments.length });

  return NextResponse.json(
    {
      id: row?.id ?? null,
      status,
      to: to.to,
      label: to.label,
      subject,
      sentAt: row?.created_at ?? new Date().toISOString(),
      copyTo: mailEnabled() && !(to.demo && isDemoAddress(p.email)) ? p.email : null,
      events: evs,
      plan: plan({ rejectionDate: c.rejection_date ?? null, events: evs, disputed: c.disputed_amount ?? null }),
    },
    { headers: { "cache-control": "no-store" } },
  );
}
