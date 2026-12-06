"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Ic, P } from "@/components/ui/Icons";
import { DOC_KINDS } from "@/lib/view/check-flow";
import { parseRupees } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { AnalysingView } from "./AnalysingView";
import { CheckErrorView } from "./CheckErrorView";
import { UploadSlot } from "./UploadSlot";
import { useCheckSubmission } from "./useCheckSubmission";
import { useTestKit } from "./useTestKit";
import { useUploadSlots } from "./useUploadSlots";

/**
 * The checker: pick the documents → upload them straight to private storage → stream the analysis stages → open
 * the result. If the AI is briefly over quota, it counts down and retries by itself with the same files.
 */
export function CheckFlow({ enabled }: { enabled: boolean }) {
  const { d, lang } = useI18n();
  const c = d.check;
  const { slots, setSlot, pick, reset } = useUploadSlots({ tooBig: c.tooBig, badType: c.badType });
  const kit = useTestKit(setSlot);
  const sub = useCheckSubmission({ slots, setSlot, lang });
  const [missing, setMissing] = useState(false);
  const summaryRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLHeadingElement>(null);

  // Move focus to what changed, for keyboard and screen-reader users.
  useEffect(() => {
    if (missing) summaryRef.current?.focus();
  }, [missing]);
  useEffect(() => {
    if (sub.view !== "form") headRef.current?.focus();
  }, [sub.view]);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!slots[0].file) {
      setSlot(0, { st: "err", msg: c.slotError });
      setMissing(true);
      return;
    }
    const form = new FormData(e.currentTarget);
    void sub.start({
      claimed: parseRupees(String(form.get("claimed") ?? "")),
      paid: parseRupees(String(form.get("paid") ?? "")),
    });
  };
  const startOver = () => {
    reset();
    sub.backToForm();
  };

  if (sub.view === "analysing") return <AnalysingView stage={sub.stage} caseId={sub.caseId} headRef={headRef} />;
  if (sub.view === "error")
    return (
      <CheckErrorView
        kind={sub.errKind}
        retryIn={sub.retryIn}
        onRetry={sub.autoRetrying ? sub.retry : startOver}
        headRef={headRef}
      />
    );

  return (
    <div className="wrap-narrow cf-form-wrap">
      <form className="stack-48" onSubmit={submit} noValidate>
        <div className="stack-16">
          <p className="eyebrow">{c.eyebrow}</p>
          <h1 className="h2 cf-title">{c.h1}</h1>
          <p className="lead">{c.lead}</p>
        </div>

        {kit && (
          <div className="kit-note" role="status">
            <span className="chip chip-yellow">{c.kit.tag}</span>
            <p>
              <b>{kit.title}.</b> {c.kit.body.replace("{verdict}", c.kit.verdicts[kit.verdict])}
            </p>
          </div>
        )}

        {!enabled && (
          <div className="card cf-banner" role="status">
            <p className="small">{c.noBackend}</p>
            <Link className="btn btn-secondary btn-sm" href="/case/sample-strong">
              {d.common.sample}
            </Link>
          </div>
        )}

        {missing && (
          <div ref={summaryRef} tabIndex={-1} className="card fade-up cf-banner cf-missing" role="alert">
            <Ic d={P.alert} />
            <div className="stack-8">
              <p className="u-fw-700">{c.missingTitle}</p>
              <p className="small muted">{c.missingBody}</p>
            </div>
          </div>
        )}

        <fieldset className="stack-16 cf-fieldset">
          <legend className="h4 cf-legend">{c.docs}</legend>
          {DOC_KINDS.map((kind, i) => (
            <UploadSlot
              key={kind}
              kind={kind}
              index={i}
              slot={slots[i]}
              enabled={enabled}
              busy={sub.busy}
              onPick={(f) => {
                if (pick(i, f) && i === 0) setMissing(false);
              }}
              onRemove={() => setSlot(i, { file: null, st: "empty", pct: 0 })}
            />
          ))}
          <p className="small muted row u-gap-8">
            <Ic d={P.camera} className="ic ic-sm" />
            {c.photoTip}
          </p>
        </fieldset>

        <fieldset className="stack-16 cf-fieldset">
          <legend className="h4 cf-legend-tight">
            {c.amounts} <span className="muted cf-optional">{c.optional}</span>
          </legend>
          <p className="small muted cf-amounts-help">{c.amountsHelp}</p>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="claimed">{c.claimed}</label>
              <div className="input-prefix">
                <span aria-hidden="true">₹</span>
                <input
                  id="claimed"
                  name="claimed"
                  className="input"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder={c.claimedPh}
                />
              </div>
            </div>
            <div className="field">
              <label htmlFor="paid">{c.paid}</label>
              <div className="input-prefix">
                <span aria-hidden="true">₹</span>
                <input
                  id="paid"
                  name="paid"
                  className="input"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder={c.paidPh}
                />
              </div>
            </div>
          </div>
        </fieldset>

        <div className="stack-16">
          <button
            type="submit"
            className="btn btn-primary btn-lg btn-block"
            disabled={!enabled || sub.busy}
            aria-busy={sub.busy}
          >
            {c.submit}
            <Ic d={P.arrow} />
          </button>
          <p className="small muted row u-gap-10 cf-privacy">
            <Ic d={P.lock} className="ic ic-sm" />
            {c.privacy}
          </p>
        </div>
      </form>
    </div>
  );
}
