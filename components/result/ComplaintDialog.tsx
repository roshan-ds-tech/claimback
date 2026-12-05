"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Ic, P } from "@/components/ui/icons";
import { complaintSubject, isDemoAddress, OMBUDSMAN_OFFICES, recipientFor, validEmail } from "@/lib/complaints";
import { fmtDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { templateLetter, type LetterFacts } from "@/lib/letters";
import type { CaseEvent, CaseView, Lang, Level } from "@/lib/types";

const MAX_FILES = 3;
const MAX_BYTES = 3.5 * 1024 * 1024;
const fmt = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
const ACCEPT = "application/pdf,image/jpeg,image/png,image/webp,image/heic";

const NAME_PH = ["[your name]", "[ನಿಮ್ಮ ಹೆಸರು]", "[आपका नाम]"];
const PHONE_PH = ["[your phone number]", "[ನಿಮ್ಮ ಫೋನ್ ಸಂಖ್ಯೆ]", "[आपका फ़ोन नंबर]"];

/** Puts the details from step 2 into the letter's [your name] / [your phone number] blanks. */
function fillContact(body: string, name: string, phone: string, email: string) {
  let out = body;
  for (const ph of NAME_PH) out = out.split(ph).join(name.trim());
  for (const ph of PHONE_PH) out = out.split(ph).join(phone.trim() ? `${phone.trim()} · ${email.trim()}` : email.trim());
  return out;
}

type Done = { status: "sent" | "demo"; to: string; label: string; sentAt: string; copyTo: string | null; replyBy: string | null };

/**
 * File a complaint without leaving ClaimBack: pick where it goes, add your contact details,
 * review the letter, attach papers, and send. The server emails it (lib/mailer.ts) and records it.
 */
export function ComplaintDialog({
  open,
  onClose,
  view,
  initialLevel,
  ombudsmanAvailable,
  lang,
  facts,
  currentBody,
  currentLevel,
  onFiled,
  onSampleFiled,
}: {
  open: boolean;
  onClose: () => void;
  view: CaseView;
  initialLevel: Level;
  ombudsmanAvailable: boolean;
  lang: Lang;
  facts: LetterFacts;
  currentBody: string;
  currentLevel: Level;
  onFiled: (events: CaseEvent[], filed: { level: Level; recipient: string; status: "sent" | "demo"; created_at: string }) => void;
  onSampleFiled: (type: CaseEvent["type"]) => void;
}) {
  const { d } = useI18n();
  const t = d.result.file;
  const isSample = view.is_sample;
  const closeRef = useRef<HTMLButtonElement>(null);

  const [step, setStep] = useState(0);
  const [level, setLevel] = useState<Level>(initialLevel);
  const [office, setOffice] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [bodies, setBodies] = useState<Partial<Record<Level, string>>>({});
  const [subject, setSubject] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [attachPdf, setAttachPdf] = useState(true);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Done | null>(null);

  // Contact details are remembered on this device only, for the next complaint.
  useEffect(() => {
    if (!open) return;
    try {
      const saved = JSON.parse(localStorage.getItem("cb_contact") ?? "{}") as { name?: string; email?: string; phone?: string; address?: string };
      // eslint-disable-next-line react-hooks/set-state-in-effect -- prefill from details saved in this browser, read after mount
      setAddress((a) => a || saved.address || "");
      setName((n) => n || saved.name || (view.patient ?? "").replace(/\s*\(demo\)\s*/i, "").replace(/X{2,}.*/, "").trim());
      setEmail((e) => e || saved.email || "");
      setPhone((p) => p || saved.phone || "");
    } catch {}
    setLevel(initialLevel);
    setStep(0);
    setDone(null);
    setError(null);
    setConsent(false);
  }, [open, initialLevel, view.patient]);

  const recipient = useMemo(() => recipientFor(level, view, office || null), [level, view, office]);
  const body = bodies[level] ?? (level === currentLevel ? currentBody : templateLetter({ level, lang, verdict: view.verdict ?? "worth", facts, findings: view.findings }));
  const subj = subject || complaintSubject(level, view);
  const bytes = files.reduce((n, f) => n + f.size, 0);
  const brackets = /\[[^\]]{2,}\]/.test(body);

  const levels: { id: Level; ok: boolean; why?: string }[] = [
    { id: "company", ok: Boolean(view.grievance_email), why: t.noInsurerEmail },
    { id: "bima_bharosa", ok: true },
    { id: "ombudsman", ok: ombudsmanAvailable, why: t.notYet },
  ];

  const step0ok = !("error" in recipient);
  const step1ok = name.trim().length >= 2 && validEmail(email) && (!phone || /^[+\d][\d\s-]{7,16}$/.test(phone)) && (level !== "ombudsman" || address.trim().length >= 10);
  const step2ok = consent && body.trim().length >= 80 && bytes <= MAX_BYTES;

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const next = [...files, ...Array.from(list)].slice(0, MAX_FILES);
    setFiles(next);
    setError(next.reduce((n, f) => n + f.size, 0) > MAX_BYTES ? t.errors.files_too_big : null);
  };

  const previewForm = async () => {
    const res = await fetch(`/api/cases/${view.id}/ombudsman-form`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, email, phone: phone || null, address, office: office || null }),
    });
    if (!res.ok) return setError(t.errors.generic);
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement("a");
    a.href = url;
    a.download = "ombudsman-complaint-form.pdf";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const send = async () => {
    if (!step2ok || "error" in recipient) return;
    setBusy(true);
    setError(null);
    try {
      localStorage.setItem("cb_contact", JSON.stringify({ name, email, phone, address }));
    } catch {}
    if (isSample) {
      // Sample cases never reach the server: show what would happen and move the tracker on this device.
      const type = level === "company" ? "sent_to_company" : level === "bima_bharosa" ? "sent_to_irdai" : "sent_to_ombudsman";
      onSampleFiled(type);
      setDone({ status: "demo", to: recipient.to, label: recipient.label, sentAt: new Date().toISOString(), copyTo: null, replyBy: null });
      setBusy(false);
      return;
    }
    const form = new FormData();
    form.set("payload", JSON.stringify({ level, office: office || null, name, email, phone: phone || null, address: level === "ombudsman" ? address : null, subject: subj, body, attachLetterPdf: attachPdf, consent: true }));
    files.forEach((f) => form.append("files", f));
    try {
      const res = await fetch(`/api/cases/${view.id}/complaint`, { method: "POST", body: form });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        const code = (json.error as string) ?? "generic";
        setError((t.errors as Record<string, string>)[code] ?? t.errors.generic);
        return;
      }
      const replyBy = (json.plan?.companyReplyBy as string | null) ?? null;
      onFiled(json.events, { level, recipient: json.to, status: json.status, created_at: json.sentAt });
      setDone({ status: json.status, to: json.to, label: json.label, sentAt: json.sentAt, copyTo: json.copyTo, replyBy });
    } catch {
      setError(t.errors.generic);
    } finally {
      setBusy(false);
    }
  };

  const demo = done?.status === "demo" || ("error" in recipient ? false : recipient.demo);

  return (
    <Dialog open={open} onClose={onClose} labelledBy="fc-h" initialFocus={closeRef}>
      <div className="fc">
        <header className="fc-head">
          <div>
            <h2 id="fc-h">{done ? (done.status === "demo" ? t.demoH : t.sentH) : t.h}</h2>
            {!done && (
              <ol className="fc-steps" aria-label={t.h}>
                {t.steps.map((s, i) => (
                  <li key={s} className={i === step ? "on" : i < step ? "done" : ""} aria-current={i === step ? "step" : undefined}>
                    <span>{i + 1}</span>
                    {s}
                  </li>
                ))}
              </ol>
            )}
          </div>
          <button ref={closeRef} type="button" className="icon-btn" aria-label={t.close} onClick={onClose}>
            <Ic d={P.x} />
          </button>
        </header>

        {done ? (
          <div className="fc-body stack-16" aria-live="polite">
            <div className={`fc-result ${done.status}`}>
              <Ic d={done.status === "demo" ? P.alert : P.check} />
              <div className="stack-8">
                <p>
                  {done.status === "demo"
                    ? fmt(t.demoBody, { to: `${done.label} <${done.to}>` })
                    : fmt(t.sentBody, { to: `${done.label} <${done.to}>`, date: fmtDate(done.sentAt.slice(0, 10)), email })}
                </p>
                {done.status === "demo" && done.copyTo && <p className="small">{fmt(t.demoCopy, { email: done.copyTo })}</p>}
                {done.status === "demo" && isSample && <p className="small">{t.sample}</p>}
              </div>
            </div>
            <p className="small muted">{done.replyBy ? fmt(t.nextStep, { date: fmtDate(done.replyBy) }) : t.nextStepGeneric}</p>
            <div className="fc-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
                {t.done}
              </button>
            </div>
          </div>
        ) : (
          <div className="fc-body">
            {step === 0 && (
              <fieldset className="stack-12">
                <legend className="fc-label">{t.to}</legend>
                {levels.map((lv) => (
                  <label key={lv.id} className={`fc-opt ${level === lv.id ? "on" : ""} ${lv.ok ? "" : "off"}`}>
                    <input type="radio" name="fc-level" value={lv.id} checked={level === lv.id} disabled={!lv.ok} onChange={() => setLevel(lv.id)} />
                    <span className="stack-4">
                      <b>{t.levels[lv.id].t}</b>
                      <span className="small muted">{lv.ok ? t.levels[lv.id].d : lv.why}</span>
                      {lv.ok && lv.id === "company" && view.grievance_email && (
                        <span className="fc-addr">
                          <span className="fc-email">{view.grievance_email}</span> <span className="fc-from">· {t.fromLetter}</span>
                        </span>
                      )}
                      {lv.id === "bima_bharosa" && (
                        <span className="fc-addr">
                          <span className="fc-email">complaints@irdai.gov.in</span>
                        </span>
                      )}
                    </span>
                  </label>
                ))}
                {level === "ombudsman" && (
                  <div className="field">
                    <label htmlFor="fc-office">{t.office}</label>
                    <select id="fc-office" className="input" value={office} onChange={(e) => setOffice(e.target.value)}>
                      <option value="">{t.officePick}</option>
                      {OMBUDSMAN_OFFICES.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.city} · {o.covers}
                        </option>
                      ))}
                    </select>
                    <p className="help">{t.officeHelp}</p>
                  </div>
                )}
                {!("error" in recipient) && recipient.demo && <p className="fc-note">{t.demoNote}</p>}
              </fieldset>
            )}

            {step === 1 && (
              <div className="stack-16">
                <div className="field">
                  <label htmlFor="fc-name">{t.name}</label>
                  <input id="fc-name" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
                  <p className="help">{t.nameHelp}</p>
                </div>
                <div className="field">
                  <label htmlFor="fc-email">{t.email}</label>
                  <input id="fc-email" className="input" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={email.length > 3 && !validEmail(email)} />
                  <p className="help">{t.emailHelp}</p>
                </div>
                <div className="field">
                  <label htmlFor="fc-phone">
                    {t.phone} <span className="muted">{d.check.optional}</span>
                  </label>
                  <input id="fc-phone" className="input" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
                {level === "ombudsman" && (
                  <div className="field">
                    <label htmlFor="fc-address">{t.address}</label>
                    <textarea id="fc-address" className="input fc-address" autoComplete="street-address" rows={3} value={address} onChange={(e) => setAddress(e.target.value)} />
                    <p className="help">{t.addressHelp}</p>
                  </div>
                )}
              </div>
            )}

            {step === 2 && !("error" in recipient) && (
              <div className="stack-16">
                <dl className="fc-review">
                  <div>
                    <dt>{t.reviewTo}</dt>
                    <dd>
                      {recipient.label} &lt;{recipient.to}&gt;
                    </dd>
                  </div>
                  <div>
                    <dt>{t.reviewReply}</dt>
                    <dd>
                      {name} &lt;{email}&gt; · {t.reviewCopy}
                    </dd>
                  </div>
                </dl>
                <div className="field">
                  <label htmlFor="fc-subject">{t.subject}</label>
                  <input id="fc-subject" className="input" value={subj} onChange={(e) => setSubject(e.target.value)} />
                </div>
                <div className="field">
                  <label htmlFor="fc-body">{t.body}</label>
                  <textarea id="fc-body" className="letter-box fc-letter" lang={lang} value={body} onChange={(e) => setBodies({ ...bodies, [level]: e.target.value })} />
                  <p className={`help ${brackets ? "fc-warn" : ""}`}>{brackets ? t.brackets : t.bodyHelp}</p>
                </div>
                <div className="field">
                  <span className="fc-label">{t.attach}</span>
                  <p className="help">{t.attachHelp}</p>
                  <label className="fc-check">
                    <input type="checkbox" checked={attachPdf} onChange={(e) => setAttachPdf(e.target.checked)} />
                    <span>{t.attachPdf}</span>
                  </label>
                  {files.length > 0 && (
                    <ul className="fc-files">
                      {files.map((f, i) => (
                        <li key={f.name + i}>
                          <Ic d={P.file} className="ic ic-sm" />
                          <span>{f.name}</span>
                          <span className="muted small">{(f.size / 1024 / 1024).toFixed(1)} MB</span>
                          <button type="button" className="rv-see" onClick={() => setFiles(files.filter((_, j) => j !== i))}>
                            {t.remove}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {files.length < MAX_FILES && (
                    <label className="btn btn-secondary btn-sm fc-add">
                      <Ic d={P.plus} />
                      {t.addFile}
                      <input type="file" accept={ACCEPT} multiple className="sr-only" onChange={(e) => addFiles(e.target.files)} />
                    </label>
                  )}
                </div>
                {level === "ombudsman" && (
                  <div className="fc-note fc-form">
                    <span>{t.formNote}</span>
                    <button type="button" className="rv-see" onClick={previewForm}>
                      {t.formPreview}
                    </button>
                  </div>
                )}
                <label className="fc-check fc-consent">
                  <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                  <span>{fmt(t.consent, { to: recipient.label })}</span>
                </label>
                {(isSample || demo) && <p className="fc-note">{isSample ? t.sample : t.demoNote}</p>}
              </div>
            )}

            {error && (
              <p className="fc-error" role="alert">
                {error}
              </p>
            )}

            <div className="fc-actions">
              {step > 0 && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStep(step - 1)} disabled={busy}>
                  {t.back}
                </button>
              )}
              {step < 2 ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={step === 0 ? !step0ok : !step1ok}
                  onClick={() => {
                    if (step === 1) setBodies({ ...bodies, [level]: fillContact(body, name, phone, email) });
                    setStep(step + 1);
                  }}
                >
                  {t.next}
                  <Ic d={P.arrow} />
                </button>
              ) : (
                <button type="button" className="btn btn-primary btn-sm" disabled={!step2ok || busy} onClick={send}>
                  <Ic d={P.send} />
                  {busy ? t.sending : t.send}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}

export const demoInsurer = (v: CaseView) => Boolean(v.grievance_email && isDemoAddress(v.grievance_email));
