"use client";
import { useRef } from "react";
import { Dialog } from "@/components/ui/Dialog";
import { Ic, P } from "@/components/ui/Icons";
import { useI18n } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/dict";
import type { CaseView, Finding } from "@/lib/types";

/** The page text with the quoted line highlighted; if the exact line isn't found, the line is shown below the page. */
function Quote({ text, line }: { text: string; line: string }) {
  const i = text.indexOf(line);
  if (i < 0)
    return (
      <>
        <p className="small muted doc-text">{text}</p>
        <p className="rv-quote-line">
          <mark className="hl-mark">{line}</mark>
        </p>
      </>
    );
  return (
    <p className="doc-text">
      {text.slice(0, i)}
      <mark className="hl-mark u-fw-600">{line}</mark>
      {text.slice(i + line.length)}
    </p>
  );
}

/** "See the line in your document": the page a finding quotes, in a dialog. */
export function ProofViewer({
  view,
  finding,
  onClose,
}: {
  view: CaseView;
  finding: Finding | null;
  onClose: () => void;
}) {
  const { d } = useI18n();
  const r = d.result;
  const closeRef = useRef<HTMLButtonElement>(null);
  const doc = finding ? view.docs.find((x) => x.kind === finding.source_doc) : null;
  const page = doc?.pages.find((p) => p.page === (finding?.page ?? 1)) ?? doc?.pages[0];
  const pages = doc ? Math.max(...doc.pages.map((p) => p.page)) : 1;

  return (
    <Dialog open={Boolean(finding)} onClose={onClose} labelledBy="viewer-h" initialFocus={closeRef}>
      {finding && (
        <>
          <div className="row-between pv-head">
            <div className="stack-8 u-gap-2">
              <p id="viewer-h" className="u-fw-700">
                {doc?.name ?? (finding.source_doc ? r.src[finding.source_doc] : "")}
              </p>
              <p className="label muted u-fw-500">{fmt(r.viewer.lineHl, { n: page?.page ?? finding.page ?? 1 })}</p>
            </div>
            <button ref={closeRef} type="button" className="icon-btn" aria-label={r.viewer.close} onClick={onClose}>
              <Ic d={P.x} />
            </button>
          </div>
          <div className="pv-body">
            <div className="paper pv-paper">
              <div className="row-between">
                <span className="label muted u-fw-500">{view.insurer}</span>
                <span className="label muted u-fw-500">{fmt(d.common.page, { n: page?.page ?? 1 })}</span>
              </div>
              <Quote text={page?.text ?? ""} line={finding.quote ?? ""} />
            </div>
          </div>
          <div className="row-between pv-foot">
            <span className="label muted u-fw-500">{fmt(r.viewer.of, { n: page?.page ?? 1, m: pages })}</span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
              {r.viewer.back}
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}
