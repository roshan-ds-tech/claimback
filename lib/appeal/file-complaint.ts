import "server-only";
import { z } from "zod";
import { CircuitOpenError } from "@/lib/infra/breaker";
import { sniff } from "@/lib/infra/filetype";
import { errMessage } from "@/lib/infra/log";
import { complaintHtml, mailEnabled, sendMail, type Attachment } from "@/lib/infra/mailer";
import { maskText } from "@/lib/infra/mask";
import { EmailZ, LevelZ, NameZ, OfficeIdZ, PhoneZ } from "@/lib/schemas";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { CaseView } from "@/lib/types";
import { needsBrowserPrint } from "@/lib/view/case-ui";
import { MAX_ATTACHMENT_BYTES, MAX_ATTACHMENTS } from "@/lib/view/complaint-form";
import { isDemoAddress, type Recipient } from "./complaints";
import { sentToCompanyOn } from "./letters";
import { ombudsmanFormPdf } from "./ombudsman-form";
import { letterPdf } from "./pdf";

/** Complaints one case can send in total. */
export const MAX_COMPLAINTS_PER_CASE = 10;

export const ComplaintPayloadZ = z.object({
  level: LevelZ,
  office: OfficeIdZ.nullish(),
  name: NameZ,
  email: EmailZ,
  phone: PhoneZ.or(z.literal("")).nullish(),
  address: z.string().trim().max(400).nullish(),
  subject: z.string().trim().min(5).max(200).nullish(),
  body: z.string().trim().min(80).max(20_000),
  attachLetterPdf: z.boolean().default(true),
  consent: z.literal(true),
});
export type ComplaintPayload = z.infer<typeof ComplaintPayloadZ>;

type Rejected = { error: string; status: number };

/** The family's own papers: at most 3 PDFs or photos, typed by their first bytes, never stored. */
export async function readAttachments(entries: FormDataEntryValue[]): Promise<Attachment[] | Rejected> {
  const files = entries.filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_ATTACHMENTS) return { error: "too_many_files", status: 400 };
  if (files.reduce((n, f) => n + f.size, 0) > MAX_ATTACHMENT_BYTES) return { error: "files_too_big", status: 413 };
  const out: Attachment[] = [];
  for (const f of files) {
    const content = Buffer.from(await f.arrayBuffer());
    const kind = sniff(content);
    if (!kind) return { error: "bad_file_type", status: 400 };
    out.push({
      filename: f.name.replace(/[^\w.\- ]+/g, "_").slice(0, 80) || "document",
      content,
      contentType: kind.mime,
    });
  }
  return out;
}

/** The Ombudsman complaint form, filled in from the case and the complainant's details. */
export async function ombudsmanFormAttachment(
  view: CaseView,
  p: ComplaintPayload,
  office: string | null,
): Promise<Attachment> {
  const sentOn = sentToCompanyOn(view.events);
  const pdf = await ombudsmanFormPdf(
    view,
    { name: p.name, email: p.email, phone: p.phone, address: p.address ?? "" },
    office,
    sentOn,
  );
  return { filename: "ombudsman-complaint-form.pdf", content: Buffer.from(pdf), contentType: "application/pdf" };
}

/** The letter as a PDF, when our PDF font can draw it (Kannada and Hindi letters go as text only). */
export async function letterAttachment(body: string, ref: string): Promise<Attachment | null> {
  if (needsBrowserPrint(body)) return null;
  return {
    filename: `complaint-${ref}.pdf`,
    content: Buffer.from(await letterPdf(body)),
    contentType: "application/pdf",
  };
}

export type SendOutcome = { status: "sent" | "demo" | "failed"; providerId: string | null; failure: string | null };

/** A demo case typed with a placeholder address (e.g. judge@example.com) is recorded only: nothing is sent. */
export const willEmail = (to: Recipient, from: string) => mailEnabled() && !(to.demo && isDemoAddress(from));

/**
 * Emails the complaint with the family as reply-to and in copy. For the demo insurer, only the family's copy is
 * sent, clearly marked as a demo of what would have gone out.
 */
export async function sendComplaint(o: {
  to: Recipient;
  p: ComplaintPayload;
  subject: string;
  ref: string;
  attachments: Attachment[];
  idempotencyKey: string;
}): Promise<SendOutcome> {
  const { to, p, subject, ref, attachments } = o;
  if (!willEmail(to, p.email)) return { status: "demo", providerId: null, failure: null };

  const contact = [p.email, p.phone].filter(Boolean).join(" · ");
  const intro = `This complaint is sent by ${p.name} (${contact}) using ClaimBack. Please reply directly to ${p.email}.`;
  const footer = `ClaimBack reference ${ref}. ClaimBack is a free tool that helps policyholders write and send their complaint; it is not a party to the claim.`;
  const text = `${intro}\n\n${p.body}\n\n--\n${footer}`;
  const demoNote = to.demo ? `[DEMO — not sent to ${to.to}] ` : "";
  try {
    const r = await sendMail({
      fromName: p.name,
      to: to.demo ? [p.email] : [to.to],
      cc: to.demo ? undefined : [p.email],
      replyTo: p.email,
      subject: demoNote + subject,
      text: to.demo ? `${demoNote}This is what ClaimBack would send to ${to.label} <${to.to}>.\n\n${text}` : text,
      html: complaintHtml({
        intro: to.demo ? `${demoNote}This is what ClaimBack would send to ${to.label}. ${intro}` : intro,
        body: p.body,
        footer,
      }),
      attachments,
      idempotencyKey: o.idempotencyKey,
    });
    return { status: to.demo ? "demo" : "sent", providerId: r.id, failure: null };
  } catch (e) {
    return {
      status: "failed",
      providerId: null,
      failure: e instanceof CircuitOpenError ? "email_busy" : errMessage(e),
    };
  }
}

/** Saves the complaint, with names and other personal numbers masked (the two email addresses are kept). */
export async function recordComplaint(o: {
  caseId: string;
  to: Recipient;
  p: ComplaintPayload;
  subject: string;
  attachments: Attachment[];
  outcome: SendOutcome;
}) {
  const { caseId, to, p, outcome } = o;
  const keep = [to.to, p.email];
  return supabaseAdmin()
    .from("complaints")
    .insert({
      case_id: caseId,
      level: p.level,
      recipient: to.to,
      office: to.office ?? null,
      from_name: maskText(p.name, keep),
      reply_to: p.email,
      subject: o.subject,
      body: maskText(p.body, keep),
      attachments: o.attachments.map((a) => ({ name: a.filename, type: a.contentType, bytes: a.content.length })),
      status: outcome.status,
      provider_id: outcome.providerId,
      error: outcome.failure,
    })
    .select("id, created_at")
    .single();
}
