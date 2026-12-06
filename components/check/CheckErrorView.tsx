"use client";
import Link from "next/link";
import type { RefObject } from "react";
import { Ic, P } from "@/components/ui/Icons";
import type { CheckError } from "@/lib/view/check-flow";
import { useI18n } from "@/lib/i18n/client";

/** What went wrong, and how to go on. When the AI is busy, a countdown to the automatic retry. */
export function CheckErrorView({
  kind,
  retryIn,
  onRetry,
  headRef,
}: {
  kind: CheckError;
  retryIn: number | null;
  onRetry: () => void;
  headRef: RefObject<HTMLHeadingElement | null>;
}) {
  const { d } = useI18n();
  const c = d.check;
  const title = { unreadable: c.err.h1, busy: c.err.busy, aibusy: c.err.aiBusy, generic: c.err.generic }[kind];

  return (
    <div className="wrap-narrow cf-status-wrap">
      <div className="card stack-24 cf-card" role="alert">
        <span className="ic-box">
          <svg className="ic ic-lg" viewBox="0 0 24 24" aria-hidden="true">
            <path d={P.file} />
            <path d="M12 11v3M12 17h.01" />
          </svg>
        </span>
        <h1 ref={headRef} tabIndex={-1} className="h3 cf-h">
          {title}
        </h1>
        {kind === "aibusy" && (
          <p className="muted cf-err-body" aria-live="polite">
            {retryIn !== null ? c.err.aiBusyRetry.replace("{n}", String(Math.max(0, retryIn))) : c.err.aiBusyGaveUp}
          </p>
        )}
        {kind === "unreadable" && (
          <>
            <p className="muted cf-err-body">{c.err.body}</p>
            <ul className="stack-12">
              {c.err.tips.map((t) => (
                <li key={t} className="row small u-gap-10 nowrap">
                  <span className="dot" />
                  {t}
                </li>
              ))}
            </ul>
          </>
        )}
        <div className="row">
          <button type="button" className="btn btn-primary" onClick={onRetry}>
            <Ic d={P.retry} />
            {c.err.retry}
          </button>
          <Link className="btn btn-secondary" href="/case/sample-strong">
            {d.common.sample}
          </Link>
        </div>
      </div>
    </div>
  );
}
