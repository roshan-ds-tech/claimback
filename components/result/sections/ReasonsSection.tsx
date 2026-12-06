"use client";
import { useState } from "react";
import { Ic, P } from "@/components/ui/Icons";
import { useI18n } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/dict";
import type { CaseView, Finding, Verdict } from "@/lib/types";

/** 02 · The engine's findings in plain words, each with its exact quote ("proof") and a link to the page it's on. */
export function ReasonsSection({
  view,
  verdict,
  shown,
  textFor,
  onSeeLine,
}: {
  view: CaseView;
  verdict: Verdict;
  shown: Finding[];
  textFor: (f: Finding) => { title: string; body: string };
  onSeeLine: (f: Finding) => void;
}) {
  const { d } = useI18n();
  const r = d.result;
  const [openProof, setOpenProof] = useState<string | null>(null);

  return (
    <section id="sec-why" className="rsec" aria-labelledby="why-h">
      <p className="rsec-n mono">02</p>
      <div className="stack-24">
        <div className="stack-8">
          <h2 id="why-h" className="rsec-h">
            {verdict === "valid" ? r.whyValidH : r.whyH}
          </h2>
          {verdict === "valid" && <p className="small muted">{r.whyValidSub}</p>}
          {view.needs_check && <p className="rv-note small">{r.checkNote}</p>}
        </div>
        <ol className="rv-reasons">
          {shown.map((f, i) => {
            const tx = textFor(f);
            const hasDoc = f.quote && view.docs.some((x) => x.kind === f.source_doc && x.pages.length);
            const open = openProof === f.key;
            return (
              <li key={f.key} className="rv-reason">
                <span className="rv-rn">{i + 1}</span>
                <div className="stack-12 u-minw-0">
                  <h3 className="rv-rt">{tx.title}</h3>
                  <p className="muted rv-body-text">{tx.body}</p>
                  {f.quote && (
                    <div className="stack-12">
                      <button
                        type="button"
                        className="rv-proof-btn"
                        aria-expanded={open}
                        onClick={() => setOpenProof(open ? null : f.key)}
                      >
                        <Ic d={P.file} className="ic ic-sm" />
                        <span className="u">{open ? r.hideProof : r.proof}</span>
                        <span className="mono rv-src">
                          {f.source_doc ? r.src[f.source_doc] : ""}
                          {f.page ? ` · ${fmt(d.common.page, { n: f.page })}` : ""}
                        </span>
                      </button>
                      {open && (
                        <figure className="rv-quote fade-up">
                          <blockquote>
                            <p>
                              “<span className="hl">{f.quote}</span>”
                            </p>
                          </blockquote>
                          {hasDoc && (
                            <button type="button" className="rv-see" onClick={() => onSeeLine(f)}>
                              {r.seeLine}
                              <Ic d={P.arrow} className="ic ic-sm" />
                            </button>
                          )}
                        </figure>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
          {verdict === "valid" && view.reason_type === "exclusion" && (
            <li className="rv-reason">
              <span className="rv-rn">{shown.length + 1}</span>
              <div className="stack-12">
                <h3 className="rv-rt">{r.tipTitle}</h3>
                <p className="muted rv-body-text">{r.tipBody}</p>
              </div>
            </li>
          )}
        </ol>
      </div>
    </section>
  );
}
