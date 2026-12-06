"use client";
import Link from "next/link";
import { Ic, P, VerdictBadge } from "@/components/ui/Icons";
import { NumberTicker } from "@/components/ui/NumberTicker";
import { useSpeech } from "@/components/hooks/useSpeech";
import { money } from "@/lib/view/case-ui";
import { caseRef, fmtDate, inr } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/dict";
import type { CaseView, Verdict } from "@/lib/types";

/** Full-width header: verdict, the one-line explanation, read-aloud, and the claimed / paid / cut receipt. */
export function VerdictHeader({
  view,
  verdict,
  sentence,
  readText,
}: {
  view: CaseView;
  verdict: Verdict;
  sentence: string;
  readText: string;
}) {
  const { d, lang } = useI18n();
  const r = d.result;
  const speech = useSpeech(lang);
  const { claimed, paid, cut, paidPct } = money(view);
  const cutCls = verdict === "valid" ? "cut-grey" : "cut";
  const cutLabel = verdict === "valid" ? r.notCovered : r.disputed;
  const pctPaid = Math.round(paidPct);

  return (
    <header className="rv-head" aria-labelledby="verdict-h">
      <div className="wrap">
        <div className="rv-crumbs">
          <Link className="rv-back" href="/">
            <span className="rv-back-ic">
              <Ic d={P.arrow} className="ic ic-sm" />
            </span>
            {d.common.back}
          </Link>
          <span className="mono rv-ref">
            {view.is_sample
              ? r.sampleLine
              : fmt(r.caseLine, { ref: caseRef(view.id, view.created_at), date: fmtDate(view.created_at) })}
          </span>
        </div>
        <div className="rv-hero">
          <div className="stack-24">
            <div className="row">
              <VerdictBadge v={verdict} label={d.common.verdict[verdict]} stamp />
              {speech.available && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  aria-pressed={speech.speaking}
                  onClick={() => (speech.speaking ? speech.stop() : speech.speak(readText))}
                >
                  <Ic d={P.speaker} />
                  {speech.speaking ? r.stop : r.read}
                </button>
              )}
            </div>
            <h1 id="verdict-h" className="rv-title">
              {sentence}
            </h1>
          </div>
          {claimed > 0 && (
            <div
              className="rv-receipt"
              aria-label={fmt(r.barLabel, { c: inr(claimed), p: inr(paid), l: cutLabel, d: inr(cut) })}
            >
              <div className="rv-row">
                <span>{r.claimed}</span>
                <NumberTicker className="num" prefix="₹" value={claimed} />
              </div>
              <div className="rv-row">
                <span>{r.paid}</span>
                <NumberTicker className="num" prefix="₹" value={paid} />
              </div>
              <div className="rbar" aria-hidden="true">
                {/* widths are data, so they stay inline */}
                <span className="paid" style={{ width: `${paidPct}%` }} />
                <span className={cutCls} style={{ width: `${100 - paidPct}%` }} />
              </div>
              <div className="rv-row rv-total">
                <span>{cutLabel}</span>
                <NumberTicker className="num" prefix="₹" value={cut} />
              </div>
              <p className="mono rv-pct">
                {pctPaid}% paid · {100 - pctPaid}% {cutLabel.toLowerCase()}
              </p>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
