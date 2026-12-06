/** Pure rules behind the complaint form: no React, no browser APIs, unit tested directly. */
import { validEmail } from "@/lib/appeal/complaints";
import type { Level } from "@/lib/types";

export const MAX_ATTACHMENTS = 3;
/** The whole request must stay under Vercel's 4.5 MB body limit. */
export const MAX_ATTACHMENT_BYTES = 3.5 * 1024 * 1024;
export const ATTACH_ACCEPT = "application/pdf,image/jpeg,image/png,image/webp,image/heic";

const NAME_BLANKS = ["[your name]", "[ನಿಮ್ಮ ಹೆಸರು]", "[आपका नाम]"];
const PHONE_BLANKS = ["[your phone number]", "[ನಿಮ್ಮ ಫೋನ್ ಸಂಖ್ಯೆ]", "[आपका फ़ोन नंबर]"];

/** Puts the contact details into the letter's [your name] / [your phone number] blanks, in any of the 3 languages. */
export function fillContact(body: string, name: string, phone: string, email: string) {
  let out = body;
  for (const ph of NAME_BLANKS) out = out.split(ph).join(name.trim());
  for (const ph of PHONE_BLANKS)
    out = out.split(ph).join(phone.trim() ? `${phone.trim()} · ${email.trim()}` : email.trim());
  return out;
}

/** A phone number as people type it: digits, spaces and dashes, optionally starting with +. */
export const PHONE_RE = /^[+\d][\d\s-]{7,16}$/;

export type Contact = { name: string; email: string; phone: string; address: string };

/** Step 2: a name, a valid email, a plausible phone if given, and a postal address for the Ombudsman. */
export const contactComplete = (c: Contact, level: Level) =>
  c.name.trim().length >= 2 &&
  validEmail(c.email) &&
  (!c.phone || PHONE_RE.test(c.phone)) &&
  (level !== "ombudsman" || c.address.trim().length >= 10);

export const totalBytes = (files: { size: number }[]) => files.reduce((n, f) => n + f.size, 0);

/** Step 3: consent given, a real letter, and attachments within the email size limit. */
export const readyToSend = (consent: boolean, body: string, files: { size: number }[]) =>
  consent && body.trim().length >= 80 && totalBytes(files) <= MAX_ATTACHMENT_BYTES;

/** The letter still has blanks like [your phone number]. */
export const hasBlanks = (body: string) => /\[[^\]]{2,}\]/.test(body);

/** The patient's name from the letter, without the "(demo)" tag or masked digits, as a starting point. */
export const nameFromPatient = (patient: string | null) =>
  (patient ?? "")
    .replace(/\s*\(demo\)\s*/i, "")
    .replace(/X{2,}.*/, "")
    .trim();
