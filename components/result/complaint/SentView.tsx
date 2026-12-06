"use client";
import { Ic, P } from "@/components/ui/Icons";
import { fmtDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/dict";

export type Sent = {
  status: "sent" | "demo";
  to: string;
  label: string;
  sentAt: string;
  copyTo: string | null;
  replyBy: string | null;
};

/** After sending: where it went (or, for demo cases, where it would have gone) and what happens next. */
export function SentView({
  sent,
  email,
  isSample,
  onClose,
}: {
  sent: Sent;
  email: string;
  isSample: boolean;
  onClose: () => void;
}) {
  const { d } = useI18n();
  const t = d.result.file;
  const to = `${sent.label} <${sent.to}>`;

  return (
    <div className="fc-body stack-16" aria-live="polite">
      <div className={`fc-result ${sent.status}`}>
        <Ic d={sent.status === "demo" ? P.alert : P.check} />
        <div className="stack-8">
          <p>
            {sent.status === "demo"
              ? fmt(t.demoBody, { to })
              : fmt(t.sentBody, { to, date: fmtDate(sent.sentAt.slice(0, 10)), email })}
          </p>
          {sent.status === "demo" && sent.copyTo && <p className="small">{fmt(t.demoCopy, { email: sent.copyTo })}</p>}
          {sent.status === "demo" && isSample && <p className="small">{t.sample}</p>}
        </div>
      </div>
      <p className="small muted">
        {sent.replyBy ? fmt(t.nextStep, { date: fmtDate(sent.replyBy) }) : t.nextStepGeneric}
      </p>
      <div className="fc-actions">
        <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
          {t.done}
        </button>
      </div>
    </div>
  );
}
