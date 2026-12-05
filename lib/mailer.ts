import "server-only";
import { breaker } from "./breaker";

/**
 * Sends complaint emails through Resend (https://resend.com) using its REST API.
 * Configured with RESEND_API_KEY and COMPLAINT_FROM (an address on a domain verified in Resend,
 * e.g. "ClaimBack Complaints <complaints@yourdomain.in>"). Without them, mailEnabled() is false and
 * complaints are recorded but not delivered.
 */
export const mailEnabled = () => Boolean(process.env.RESEND_API_KEY && process.env.COMPLAINT_FROM);

const resend = breaker("email", { failureThreshold: 3, windowMs: 60_000, cooldownMs: 60_000, isFailure: (e) => ((e as { status?: number }).status ?? 500) >= 500 });

export type Mail = {
  fromName: string;
  to: string[];
  cc?: string[];
  replyTo: string;
  subject: string;
  text: string;
  html: string;
  attachments?: { filename: string; content: Buffer; contentType: string }[];
  idempotencyKey: string;
};

/** Display name like "Meera Rao via ClaimBack", with characters that could break the header removed. */
const display = (name: string) => `${name.replace(/[<>"\r\n,;]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60)} via ClaimBack`;

export async function sendMail(m: Mail): Promise<{ id: string }> {
  const fromAddr = /<([^>]+)>/.exec(process.env.COMPLAINT_FROM!)?.[1] ?? process.env.COMPLAINT_FROM!;
  return resend.exec(async () => {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json", "idempotency-key": m.idempotencyKey },
      body: JSON.stringify({
        from: `${display(m.fromName)} <${fromAddr}>`,
        to: m.to,
        cc: m.cc,
        reply_to: m.replyTo,
        subject: m.subject,
        text: m.text,
        html: m.html,
        attachments: m.attachments?.map((a) => ({ filename: a.filename, content: a.content.toString("base64"), content_type: a.contentType })),
        tags: [{ name: "kind", value: "complaint" }],
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const json = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok || !json.id) throw Object.assign(new Error(json.message ?? `email ${res.status}`), { status: res.status });
    return { id: json.id };
  });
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
