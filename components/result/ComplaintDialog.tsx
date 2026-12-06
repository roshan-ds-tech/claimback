"use client";
import { useMemo, useRef, useState } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { complaintSubject, recipientFor } from "@/lib/appeal/complaints";
import { contactComplete, fillContact, MAX_ATTACHMENT_BYTES, readyToSend, totalBytes } from "@/lib/view/complaint-form";
import { useI18n } from "@/lib/i18n/client";
import { templateLetter, type LetterFacts } from "@/lib/appeal/letters";
import type { CaseEvent, CaseView, Lang, Level, Verdict } from "@/lib/types";
import { ContactStep } from "./complaint/ContactStep";
import { FlowHeader, StepActions } from "./complaint/FlowChrome";
import { LevelStep } from "./complaint/LevelStep";
import { ReviewStep } from "./complaint/ReviewStep";
import { SentView } from "./complaint/SentView";
import { useComplaintDraft, type ComplaintDraft } from "./complaint/useComplaintDraft";
import { useComplaintSubmit } from "./complaint/useComplaintSubmit";

/** Steps: 0 where it goes, 1 who it is from, 2 review and send. */
const LAST_STEP = 2;

type Filed = { level: Level; recipient: string; status: "sent" | "demo"; created_at: string };
type Props = {
  open: boolean;
  onClose: () => void;
  view: CaseView;
  verdict: Verdict;
  initialLevel: Level;
  ombudsmanAvailable: boolean;
  lang: Lang;
  facts: LetterFacts;
  currentBody: string;
  currentLevel: Level;
  onFiled: (events: CaseEvent[], filed: Filed) => void;
  onSampleFiled: (type: CaseEvent["type"]) => void;
};

/**
 * File a complaint without leaving ClaimBack: pick where it goes, add your contact details, review the letter,
 * attach papers, and send. The server emails it (lib/infra/mailer.ts) and records it.
 * What's typed is kept between openings (the draft); each opening starts again at step 1.
 */
export function ComplaintDialog(props: Props) {
  const draft = useComplaintDraft(props.view.patient);
  const closeRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog open={props.open} onClose={props.onClose} labelledBy="fc-h" initialFocus={closeRef}>
      {/* Mounted only while open, so every opening starts fresh at the level it was opened with. */}
      <ComplaintFlow {...props} draft={draft} closeRef={closeRef} />
    </Dialog>
  );
}

function ComplaintFlow({
  onClose,
  view,
  verdict,
  initialLevel,
  ombudsmanAvailable,
  lang,
  facts,
  currentBody,
  currentLevel,
  onFiled,
  onSampleFiled,
  draft,
  closeRef,
}: Props & { draft: ComplaintDraft; closeRef: React.RefObject<HTMLButtonElement | null> }) {
  const { d } = useI18n();
  const t = d.result.file;
  const [step, setStep] = useState(0);
  const [level, setLevel] = useState<Level>(initialLevel);
  const [consent, setConsent] = useState(false);
  const submit = useComplaintSubmit({ view, draft, messages: t.errors, onFiled, onSampleFiled });
  const { busy, error, sent } = submit;
  const { contact, office, files } = draft;

  const recipient = useMemo(() => recipientFor(level, view, office || null), [level, view, office]);
  const body =
    draft.bodies[level] ??
    (level === currentLevel ? currentBody : templateLetter({ level, lang, verdict, facts, findings: view.findings }));
  const subject = draft.subject || complaintSubject(level, view);
  const canGoOn = step === 0 ? !("error" in recipient) : contactComplete(contact, level);
  const canSend = readyToSend(consent, body, files);
  const send = () => {
    if (canSend && !("error" in recipient)) void submit.send(level, recipient, subject, body);
  };

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const next = draft.addFiles(Array.from(list));
    submit.setError(totalBytes(next) > MAX_ATTACHMENT_BYTES ? t.errors.files_too_big : null);
  };

  const next = () => {
    if (step === 1) draft.setBody(level, fillContact(body, contact.name, contact.phone, contact.email));
    setStep(step + 1);
  };
  const demo = !("error" in recipient) && recipient.demo;

  return (
    <div className="fc">
      <FlowHeader step={step} sentStatus={sent?.status ?? null} closeRef={closeRef} onClose={onClose} />

      {sent ? (
        <SentView sent={sent} email={contact.email} isSample={view.is_sample} onClose={onClose} />
      ) : (
        <div className="fc-body">
          {step === 0 && (
            <LevelStep
              view={view}
              level={level}
              onLevel={setLevel}
              office={office}
              onOffice={draft.setOffice}
              ombudsmanAvailable={ombudsmanAvailable}
              recipient={recipient}
            />
          )}
          {step === 1 && <ContactStep contact={contact} onChange={draft.updateContact} level={level} />}
          {step === LAST_STEP && !("error" in recipient) && (
            <ReviewStep
              draft={draft}
              recipient={recipient}
              level={level}
              lang={lang}
              subject={subject}
              body={body}
              consent={consent}
              onConsent={setConsent}
              onFiles={addFiles}
              onPreviewForm={submit.previewForm}
              note={view.is_sample ? t.sample : demo ? t.demoNote : null}
            />
          )}

          {error && (
            <p className="fc-error" role="alert">
              {error}
            </p>
          )}

          <StepActions
            step={step}
            lastStep={LAST_STEP}
            canGoOn={canGoOn}
            canSend={canSend}
            busy={busy}
            onBack={() => setStep(step - 1)}
            onNext={next}
            onSend={send}
          />
        </div>
      )}
    </div>
  );
}
