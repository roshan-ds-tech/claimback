import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env, requireEnv } from "./env";
import { breaker } from "./breaker";

/**
 * Sends complaint emails. Two transports, chosen by which settings exist:
 *   1. Gmail SMTP: SMTP_USER (a Gmail address) + SMTP_PASS (a Google App Password). The complaint comes from
 *      that Gmail address, shown as "<family name> via ClaimBack". No domain needed. Gmail allows ~500 a day.
 *   2. Resend: RESEND_API_KEY + COMPLAINT_FROM (an address on a domain verified in Resend).
 * Without either, mailEnabled() is false and real complaints are refused with "mail_off".
 */
const smtpReady = () => Boolean(env().SMTP_USER && env().SMTP_PASS);
const resendReady = () => Boolean(env().RESEND_API_KEY && env().COMPLAINT_FROM);
export const mailEnabled = () => smtpReady() || resendReady();
export const mailTransport = () => (smtpReady() ? "gmail-smtp" : resendReady() ? "resend" : "off");

const mail = breaker("email", {
  failureThreshold: 3,
  windowMs: 60_000,
  cooldownMs: 60_000,
  isFailure: (e) => ((e as { status?: number }).status ?? 500) >= 500,
});

export type Attachment = { filename: string; content: Buffer; contentType: string };

export type Mail = {
  fromName: string;
  to: string[];
  cc?: string[];
  replyTo: string;
  subject: string;
  text: string;
  html: string;
  attachments?: Attachment[];
  idempotencyKey: string;
};

/** Display name like "Meera Rao via ClaimBack", with characters that could break the header removed. */
const display = (name: string) =>
  `${name
    .replace(/[<>"\r\n,;]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60)} via ClaimBack`;

let smtp: Transporter | null = null;
function smtpTransport() {
  smtp ??= nodemailer.createTransport({
    host: env().SMTP_HOST ?? "smtp.gmail.com",
    port: Number(env().SMTP_PORT ?? 465),
    secure: Number(env().SMTP_PORT ?? 465) === 465,
    auth: { user: env().SMTP_USER, pass: env().SMTP_PASS?.replace(/\s+/g, "") },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  return smtp;
}

async function viaSmtp(m: Mail): Promise<{ id: string }> {
  try {
    const info = await smtpTransport().sendMail({
      from: { name: display(m.fromName), address: requireEnv("SMTP_USER") },
      to: m.to,
      cc: m.cc,
      replyTo: m.replyTo,
      subject: m.subject,
      text: m.text,
      html: m.html,
      attachments: m.attachments?.map((a) => ({
        filename: a.filename,
        content: a.content,
        contentType: a.contentType,
      })),
      headers: { "X-ClaimBack-Ref": m.idempotencyKey.slice(0, 120) },
    });
    if (info.rejected?.length)
      throw Object.assign(new Error(`rejected ${info.rejected.length} recipient(s)`), { status: 400 });
    return { id: info.messageId };
  } catch (e) {
    const code = (e as { responseCode?: number; code?: string }).responseCode;
    // 535 = bad app password (our setup), 5xx recipient errors (bad input) don't say the service is down.
    throw Object.assign(e instanceof Error ? e : new Error(String(e)), {
      status: code && code >= 500 && code < 600 ? 400 : 503,
    });
  }
}

async function viaResend(m: Mail): Promise<{ id: string }> {
  const from = requireEnv("COMPLAINT_FROM");
  const fromAddr = /<([^>]+)>/.exec(from)?.[1] ?? from;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${env().RESEND_API_KEY}`,
      "content-type": "application/json",
      "idempotency-key": m.idempotencyKey,
    },
    body: JSON.stringify({
      from: `${display(m.fromName)} <${fromAddr}>`,
      to: m.to,
      cc: m.cc,
      reply_to: m.replyTo,
      subject: m.subject,
      text: m.text,
      html: m.html,
      attachments: m.attachments?.map((a) => ({
        filename: a.filename,
        content: a.content.toString("base64"),
        content_type: a.contentType,
      })),
      tags: [{ name: "kind", value: "complaint" }],
    }),
    signal: AbortSignal.timeout(20_000),
  });
  const json = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
  if (!res.ok || !json.id)
    throw Object.assign(new Error(json.message ?? `email ${res.status}`), { status: res.status });
  return { id: json.id };
}

export async function sendMail(m: Mail): Promise<{ id: string }> {
  return mail.exec(() => (smtpReady() ? viaSmtp(m) : viaResend(m)));
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Plain, printable HTML: the letter as written, plus a short header saying how to reply. */
export function complaintHtml(o: { intro: string; body: string; footer: string }) {
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#fff;color:#111;font:15px/1.6 -apple-system,Segoe UI,Roboto,Arial,sans-serif">
<p style="margin:0 0 16px;padding:10px 12px;border:1px solid #e5e5e5;border-radius:6px;color:#444;font-size:13px">${esc(o.intro)}</p>
<div style="white-space:pre-wrap">${esc(o.body)}</div>
<p style="margin:24px 0 0;color:#777;font-size:12px">${esc(o.footer)}</p>
</body></html>`;
}
