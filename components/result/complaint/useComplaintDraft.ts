"use client";
import { useState } from "react";
import { MAX_ATTACHMENTS, nameFromPatient, type Contact } from "@/lib/view/complaint-form";
import type { Level } from "@/lib/types";

const KEY = "cb_contact";

/** Contact details remembered on this device only (localStorage), for the next complaint. */
function savedContact(): Partial<Contact> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {}; // server render, private mode or blocked storage
  }
}

/**
 * What the family has filled in so far. It survives closing and reopening the dialog; contact details are also
 * prefilled from this device and saved back when a complaint is sent. (The dialog never renders on the server,
 * so the server's empty prefill is never shown.)
 */
export function useComplaintDraft(patient: string | null) {
  const [contact, setContact] = useState<Contact>(() => {
    const s = savedContact();
    return {
      name: s.name || nameFromPatient(patient),
      email: s.email ?? "",
      phone: s.phone ?? "",
      address: s.address ?? "",
    };
  });
  const [office, setOffice] = useState("");
  const [bodies, setBodies] = useState<Partial<Record<Level, string>>>({});
  const [subject, setSubject] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [attachPdf, setAttachPdf] = useState(true);

  return {
    contact,
    updateContact: (patch: Partial<Contact>) => setContact((c) => ({ ...c, ...patch })),
    rememberContact: () => {
      try {
        localStorage.setItem(KEY, JSON.stringify(contact));
      } catch {
        // not remembered, but the complaint still goes
      }
    },
    office,
    setOffice,
    bodies,
    setBody: (level: Level, body: string) => setBodies((b) => ({ ...b, [level]: body })),
    subject,
    setSubject,
    files,
    addFiles: (list: File[]) => {
      const next = [...files, ...list].slice(0, MAX_ATTACHMENTS);
      setFiles(next);
      return next;
    },
    removeFile: (i: number) => setFiles(files.filter((_, j) => j !== i)),
    attachPdf,
    setAttachPdf,
  };
}
export type ComplaintDraft = ReturnType<typeof useComplaintDraft>;
