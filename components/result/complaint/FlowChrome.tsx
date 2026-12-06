"use client";
import { Ic, P } from "@/components/ui/Icons";
import { useI18n } from "@/lib/i18n/client";

/** Title, the three numbered steps (until it's sent), and the close button. */
export function FlowHeader({
  step,
  sentStatus,
  closeRef,
  onClose,
}: {
  step: number;
  sentStatus: "sent" | "demo" | null;
  closeRef: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}) {
  const { d } = useI18n();
  const t = d.result.file;
  const title = sentStatus === "demo" ? t.demoH : sentStatus === "sent" ? t.sentH : t.h;
  return (
    <header className="fc-head">
      <div>
        <h2 id="fc-h">{title}</h2>
        {!sentStatus && (
          <ol className="fc-steps" aria-label={t.h}>
            {t.steps.map((s, i) => (
              <li
                key={s}
                className={i === step ? "on" : i < step ? "done" : ""}
                aria-current={i === step ? "step" : undefined}
              >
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
  );
}

/** Back, then Continue on steps 1–2 or Send on step 3. */
export function StepActions(o: {
  step: number;
  lastStep: number;
  canGoOn: boolean;
  canSend: boolean;
  busy: boolean;
  onBack: () => void;
  onNext: () => void;
  onSend: () => void;
}) {
  const { d } = useI18n();
  const t = d.result.file;
  return (
    <div className="fc-actions">
      {o.step > 0 && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={o.onBack} disabled={o.busy}>
          {t.back}
        </button>
      )}
      {o.step < o.lastStep ? (
        <button type="button" className="btn btn-primary btn-sm" disabled={!o.canGoOn} onClick={o.onNext}>
          {t.next}
          <Ic d={P.arrow} />
        </button>
      ) : (
        <button type="button" className="btn btn-primary btn-sm" disabled={!o.canSend || o.busy} onClick={o.onSend}>
          <Ic d={P.send} />
          {o.busy ? t.sending : t.send}
        </button>
      )}
    </div>
  );
}
