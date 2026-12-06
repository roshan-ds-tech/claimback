"use client";
import { useState } from "react";
import { useToast } from "@/components/layout/Providers";
import { downloadBlob, printLetter } from "@/components/ui/files";
import { Ic, P } from "@/components/ui/Icons";
import { letterFileName, mailtoLink, needsBrowserPrint, recipientEmail } from "@/lib/view/case-ui";
import { useI18n } from "@/lib/i18n/client";
import { fmt, LANG_LABEL } from "@/lib/i18n/dict";
import { LANGS, type CaseView, type Lang, type Level } from "@/lib/types";
import type { LetterState } from "../useLetter";

/** "Copied" shows this long after copying the letter. */
const COPIED_MS = 2400;

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

/** The editable appeal letter: level and language options, then email, PDF, copy and WhatsApp. */
export function LetterCard({
  view,
  letter,
  ombudsmanAvailable,
}: {
  view: CaseView;
  letter: LetterState;
  ombudsmanAvailable: boolean;
}) {
  const { d } = useI18n();
  const r = d.result;
  const toast = useToast();
  const { level, letterLang, body, setBody, making, makeLetter } = letter;
  const [showOpts, setShowOpts] = useState(false);
  const [copied, setCopied] = useState(false);
  const levels: Level[] = ["company", "bima_bharosa", ...(ombudsmanAvailable ? (["ombudsman"] as const) : [])];
  const to = recipientEmail(level, view.grievance_email);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(body);
      setCopied(true);
      setTimeout(() => setCopied(false), COPIED_MS);
      toast(r.toast.copied);
    } catch {
      toast(r.toast.fail);
    }
  };
  const pdf = async () => {
    if (needsBrowserPrint(body)) {
      if (printLetter(body, letterLang)) toast(r.toast.pdf);
      return;
    }
    const res = await fetch(`/api/cases/${view.id}/letter.pdf`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ body }),
    });
    if (!res.ok) return toast(r.toast.fail);
    downloadBlob(letterFileName(view.claim_number), await res.blob());
    toast(r.toast.pdf);
  };

  return (
    <>
      <div className="rv-opts">
        <p className="small">
          <span className="muted">{r.letterFor}:</span> <b>{r.next.levels[level]}</b> · <b>{LANG_LABEL[letterLang]}</b>
        </p>
        <button
          type="button"
          className="rv-see"
          aria-expanded={showOpts}
          aria-controls="letter-opts"
          onClick={() => setShowOpts(!showOpts)}
        >
          {r.options}
        </button>
      </div>
      {showOpts && (
        <div id="letter-opts" className="row u-gap-16 u-items-flex-end fade-up">
          <div className="field rv-field-level">
            <label htmlFor="level">{r.next.level}</label>
            <select
              id="level"
              className="input"
              value={level}
              onChange={(e) => makeLetter(e.target.value as Level, letterLang)}
            >
              {levels.map((lv) => (
                <option key={lv} value={lv}>
                  {r.next.levels[lv]}
                </option>
              ))}
            </select>
          </div>
          <div className="field rv-field-lang">
            <label htmlFor="letter-lang">{r.next.lang}</label>
            <select
              id="letter-lang"
              className="input"
              value={letterLang}
              onChange={(e) => makeLetter(level, e.target.value as Lang)}
            >
              {LANGS.map((l) => (
                <option key={l} value={l}>
                  {LANG_LABEL[l]}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
      <div className="field">
        <label htmlFor="letter">{r.next.letterLabel}</label>
        <textarea
          id="letter"
          className="letter-box"
          lang={letterLang}
          value={making ? r.next.making : body}
          onChange={(e) => setBody(e.target.value)}
          aria-busy={making}
          disabled={making}
        />
        <p className="help">{r.next.brackets}</p>
      </div>
      <div className="row u-gap-10 rv-actions">
        <a
          className="btn btn-secondary btn-sm"
          href={mailtoLink(level, view.grievance_email, view.claim_number, body)}
          onClick={() => toast(r.toast.email)}
        >
          <Ic d={P.mail} />
          {r.next.email}
        </a>
        <button type="button" className="btn btn-secondary btn-sm" onClick={pdf}>
          <Ic d={P.download} />
          {r.next.pdf}
        </button>
        <button type="button" className="btn btn-secondary btn-sm" onClick={copy}>
          <Ic d={P.copy} />
          {copied ? r.next.copied : r.next.copy}
        </button>
        <a className="btn btn-secondary btn-sm" href={`https://wa.me/?text=${encodeURIComponent(body)}`} {...ext}>
          <Ic d={P.chat} />
          {r.next.whatsapp}
        </a>
      </div>
      <p className="small muted">
        {level === "ombudsman" ? "" : to ? fmt(r.next.emailTo, { email: to }) : r.next.emailNone}
      </p>
    </>
  );
}
