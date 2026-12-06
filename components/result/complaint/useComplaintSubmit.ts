"use client";
import { useState } from "react";
import { downloadBlob } from "@/components/ui/files";
import { EVENT_FOR, type Recipient } from "@/lib/appeal/complaints";
import type { CaseEvent, CaseView, Level } from "@/lib/types";
import type { Sent } from "./SentView";
import type { ComplaintDraft } from "./useComplaintDraft";

type Filed = { level: Level; recipient: string; status: "sent" | "demo"; created_at: string };

/** What POST /api/cases/:id/complaint returns on success. */
type FiledResponse = {
  status: "sent" | "demo";
  to: string;
  label: string;
  sentAt: string;
  copyTo: string | null;
  events: CaseEvent[];
  plan?: { companyReplyBy?: string | null };
};
const isFiled = (v: unknown): v is FiledResponse => {
  const r = v as FiledResponse | null;
  return Boolean(
    r && (r.status === "sent" || r.status === "demo") && typeof r.to === "string" && Array.isArray(r.events),
  );
};
const errorCode = (v: unknown) => {
  const e = (v as { error?: unknown } | null)?.error;
  return typeof e === "string" ? e : "generic";
};

/**
 * Sending the complaint (or, for sample cases, showing what would be sent) and previewing the Ombudsman form.
 * `messages` maps the server's error codes to text.
 */
export function useComplaintSubmit(o: {
  view: CaseView;
  draft: ComplaintDraft;
  messages: Record<string, string> & { generic: string };
  onFiled: (events: CaseEvent[], filed: Filed) => void;
  onSampleFiled: (type: CaseEvent["type"]) => void;
}) {
  const { view, draft, messages } = o;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<Sent | null>(null);
  const { contact, office } = draft;

  const previewForm = async () => {
    const res = await fetch(`/api/cases/${view.id}/ombudsman-form`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: contact.name,
        email: contact.email,
        phone: contact.phone || null,
        address: contact.address,
        office: office || null,
      }),
    });
    if (!res.ok) return setError(messages.generic);
    downloadBlob("ombudsman-complaint-form.pdf", await res.blob());
  };

  const send = async (level: Level, to: Recipient, subject: string, body: string) => {
    setBusy(true);
    setError(null);
    draft.rememberContact();
    if (view.is_sample) {
      // Sample cases never reach the server: show what would happen and move the tracker on this device.
      o.onSampleFiled(EVENT_FOR[level]);
      setSent({
        status: "demo",
        to: to.to,
        label: to.label,
        sentAt: new Date().toISOString(),
        copyTo: null,
        replyBy: null,
      });
      setBusy(false);
      return;
    }
    const form = new FormData();
    const payload = {
      level,
      office: office || null,
      name: contact.name,
      email: contact.email,
      phone: contact.phone || null,
      address: level === "ombudsman" ? contact.address : null,
      subject,
      body,
      attachLetterPdf: draft.attachPdf,
      consent: true,
    };
    form.set("payload", JSON.stringify(payload));
    draft.files.forEach((f) => form.append("files", f));
    try {
      const res = await fetch(`/api/cases/${view.id}/complaint`, { method: "POST", body: form });
      const json: unknown = await res.json().catch(() => null);
      if (!res.ok || !isFiled(json)) return setError(messages[errorCode(json)] ?? messages.generic);
      o.onFiled(json.events, { level, recipient: json.to, status: json.status, created_at: json.sentAt });
      setSent({
        status: json.status,
        to: json.to,
        label: json.label,
        sentAt: json.sentAt,
        copyTo: json.copyTo,
        replyBy: json.plan?.companyReplyBy ?? null,
      });
    } catch {
      setError(messages.generic);
    } finally {
      setBusy(false);
    }
  };

  return { busy, error, setError, sent, send, previewForm };
}
