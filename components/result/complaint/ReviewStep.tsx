"use client";
import { Ic, P } from "@/components/ui/Icons";
import { ATTACH_ACCEPT, hasBlanks, MAX_ATTACHMENTS } from "@/lib/view/complaint-form";
import type { Recipient } from "@/lib/appeal/complaints";
import { useI18n } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/dict";
import type { Lang, Level } from "@/lib/types";
import type { ComplaintDraft } from "./useComplaintDraft";

/** Step 3: review the recipient, subject and letter, attach papers, give consent. */
export function ReviewStep(props: {
  draft: ComplaintDraft;
  recipient: Recipient;
  level: Level;
  lang: Lang;
  subject: string;
  body: string;
  consent: boolean;
  onConsent: (v: boolean) => void;
  onFiles: (list: FileList | null) => void;
  onPreviewForm: () => void;
  note: string | null;
}) {
  const { draft, recipient, level, lang, subject, body, consent, onConsent, onFiles, onPreviewForm, note } = props;
  const { d } = useI18n();
  const t = d.result.file;
  const blanks = hasBlanks(body);

  return (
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
            {draft.contact.name} &lt;{draft.contact.email}&gt; · {t.reviewCopy}
          </dd>
        </div>
      </dl>
      <div className="field">
        <label htmlFor="fc-subject">{t.subject}</label>
        <input id="fc-subject" className="input" value={subject} onChange={(e) => draft.setSubject(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="fc-body">{t.body}</label>
        <textarea
          id="fc-body"
          className="letter-box fc-letter"
          lang={lang}
          value={body}
          onChange={(e) => draft.setBody(level, e.target.value)}
        />
        <p className={`help ${blanks ? "fc-warn" : ""}`}>{blanks ? t.brackets : t.bodyHelp}</p>
      </div>
      <div className="field">
        <span className="fc-label">{t.attach}</span>
        <p className="help">{t.attachHelp}</p>
        <label className="fc-check">
          <input type="checkbox" checked={draft.attachPdf} onChange={(e) => draft.setAttachPdf(e.target.checked)} />
          <span>{t.attachPdf}</span>
        </label>
        {draft.files.length > 0 && (
          <ul className="fc-files">
            {draft.files.map((f, i) => (
              <li key={f.name + i}>
                <Ic d={P.file} className="ic ic-sm" />
                <span>{f.name}</span>
                <span className="muted small">{(f.size / 1024 / 1024).toFixed(1)} MB</span>
                <button type="button" className="rv-see" onClick={() => draft.removeFile(i)}>
                  {t.remove}
                </button>
              </li>
            ))}
          </ul>
        )}
        {draft.files.length < MAX_ATTACHMENTS && (
          <label className="btn btn-secondary btn-sm fc-add">
            <Ic d={P.plus} />
            {t.addFile}
            <input
              type="file"
              accept={ATTACH_ACCEPT}
              multiple
              className="sr-only"
              onChange={(e) => onFiles(e.target.files)}
            />
          </label>
        )}
      </div>
      {level === "ombudsman" && (
        <div className="fc-note fc-form">
          <span>{t.formNote}</span>
          <button type="button" className="rv-see" onClick={onPreviewForm}>
            {t.formPreview}
          </button>
        </div>
      )}
      <label className="fc-check fc-consent">
        <input type="checkbox" checked={consent} onChange={(e) => onConsent(e.target.checked)} />
        <span>{fmt(t.consent, { to: recipient.label })}</span>
      </label>
      {note && <p className="fc-note">{note}</p>}
    </div>
  );
}
