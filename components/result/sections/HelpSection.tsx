"use client";
import { Ic, P } from "@/components/ui/Icons";
import { docsChecklistKeys } from "@/lib/view/case-ui";
import { fmtDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/dict";
import { LINKS } from "@/lib/content/links";
import type { CaseView, Verdict } from "@/lib/types";

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

/** A folded section: title and subtitle in the summary, content when opened. */
function Fold({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <details className="fold rv-fold">
      <summary>
        <span className="stack-8 rv-fold-sum">
          <span className="rv-lt">{title}</span>
          <span className="small muted">{sub}</span>
        </span>
        <span className="chev" aria-hidden="true">
          <Ic d={P.chev} />
        </span>
      </summary>
      {children}
    </details>
  );
}

/** 05 · Where to go next (IRDAI, Ombudsman, consumer court) and the documents to keep ready. */
export function HelpSection({
  view,
  verdict,
  ombudsmanAvailable,
}: {
  view: CaseView;
  verdict: Verdict;
  ombudsmanAvailable: boolean;
}) {
  const { d } = useI18n();
  const r = d.result;
  const docs = docsChecklistKeys(view, verdict).map((k) =>
    k === "letter" ? fmt(r.docsList.letter, { date: fmtDate(view.rejection_date) }) : r.docsList[k],
  );

  return (
    <section id="sec-ladder" className="rsec rsec-help" aria-label={r.moreHelp}>
      <p className="rsec-n mono">05</p>
      <div className="stack-16">
        <h2 className="rsec-h">{r.moreHelp}</h2>
        <Fold title={r.ladder.h} sub={r.ladder.sub}>
          <ol className="rv-ladder">
            <li>
              <p className="rv-lt">{r.ladder.bima}</p>
              <p className="small muted">{r.ladder.bimaWhen}</p>
              <p className="small">{r.ladder.bimaMeta}</p>
              <a className="link label" href={LINKS.bimaBharosa.href} {...ext}>
                {LINKS.bimaBharosa.label} · 155255
              </a>
            </li>
            <li>
              <p className="rv-lt">{r.ladder.omb}</p>
              {ombudsmanAvailable ? (
                <>
                  <p className="small muted">{r.ladder.ombWhen}</p>
                  <p className="small">{r.ladder.ombMeta}</p>
                  <a className="link label" href={LINKS.ombudsman.href} {...ext}>
                    {LINKS.ombudsman.label}
                  </a>
                </>
              ) : (
                <p className="small muted">{r.ladder.ombNo}</p>
              )}
            </li>
            <li>
              <p className="rv-lt">{r.ladder.con}</p>
              <p className="small muted">{r.ladder.conWhen}</p>
              <p className="small">{r.ladder.conMeta}</p>
              <a className="link label" href={LINKS.consumer.href} {...ext}>
                {LINKS.consumer.label}
              </a>
            </li>
          </ol>
          <p className="small muted rv-ladder-foot">{r.ladder.foot}</p>
        </Fold>
        <Fold title={r.docsH} sub={fmt(r.docsSub, { n: docs.length })}>
          <div className="rv-docs">
            {docs.map((x) => (
              <label key={x} className="check-row">
                <input type="checkbox" />
                <span className="small">{x}</span>
              </label>
            ))}
          </div>
        </Fold>
      </div>
    </section>
  );
}
