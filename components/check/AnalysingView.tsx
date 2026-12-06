"use client";
import Link from "next/link";
import type { RefObject } from "react";
import { Ic, P } from "@/components/ui/Icons";
import { analysingPct } from "@/lib/view/check-flow";
import { useI18n } from "@/lib/i18n/client";

/** Progress while the case is analysed: reading (Gemini) → checking (our rules) → writing. */
export function AnalysingView({
  stage,
  caseId,
  headRef,
}: {
  stage: number;
  caseId: string | null;
  headRef: RefObject<HTMLHeadingElement | null>;
}) {
  const { d } = useI18n();
  const c = d.check;
  const pct = analysingPct(stage);

  return (
    <div className="wrap-narrow cf-status-wrap">
      <div className="card stack-32 cf-card cf-card-raised" aria-busy={stage < 3}>
        <div className="stack-12">
          <p className="eyebrow">{c.an.eyebrow}</p>
          <h1 ref={headRef} tabIndex={-1} className="h3 cf-h" aria-live="polite">
            {c.an.heads[Math.min(stage, 3)]}
          </h1>
          <p className="muted cf-time">{c.an.time}</p>
        </div>
        <div
          className="progress progress-lg"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-label={c.an.progress}
        >
          <span style={{ width: `${pct}%` }} />
        </div>
        <ol>
          {c.an.stages.map((g, i) => {
            const done = i < stage;
            const active = i === stage;
            return (
              <li key={g.label} className={`stage-row ${done ? "done" : active ? "active" : "pending"}`}>
                <span className={`n ${active ? "pulse" : ""}`}>
                  {done ? <Ic d={P.check} className="ic ic-sm" /> : i + 1}
                </span>
                <div className="stack-8 u-gap-2">
                  <p className="u-fw-700">{g.label}</p>
                  <p className="small muted">{g.sub}</p>
                </div>
                <span className="label muted u-fw-500">{done ? c.an.done : active ? c.an.working : c.an.next}</span>
              </li>
            );
          })}
        </ol>
        {stage >= 3 && caseId && (
          <Link className="btn btn-primary btn-lg btn-block fade-up" href={`/case/${caseId}`}>
            {c.an.see}
            <Ic d={P.arrow} />
          </Link>
        )}
        <p className="well small cf-good">
          <b>{c.an.good}</b> {c.an.goodV}
        </p>
      </div>
    </div>
  );
}
