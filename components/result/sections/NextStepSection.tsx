"use client";
import Link from "next/link";
import { useState } from "react";
import { Ic, P } from "@/components/ui/Icons";
import { fmtDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import type { plan } from "@/lib/engine/deadlines";
import type { CaseView, Level, Verdict } from "@/lib/types";
import type { LetterState } from "../useLetter";
import { LetterCard } from "./LetterCard";
import { Tracker } from "./Tracker";

type Plan = ReturnType<typeof plan>;
type Filed = NonNullable<CaseView["complaints"]>;

/** "Send it for me": opens the complaint dialog at the current level. */
function SendCta({ onFile }: { onFile: () => void }) {
  const { d } = useI18n();
  const r = d.result;
  return (
    <div className="rv-send">
      <div className="stack-4">
        <p className="rv-file-h">{r.file.ctaH}</p>
        <p className="small rv-dim">{r.file.ctaSub}</p>
      </div>
      <button type="button" className="btn btn-primary btn-sm" onClick={onFile}>
        <Ic d={P.send} />
        {r.file.cta}
      </button>
    </div>
  );
}

function FiledList({ filed }: { filed: Filed }) {
  const { d } = useI18n();
  const r = d.result;
  return (
    <div className="rv-filed">
      <p className="rv-file-h">{r.file.history}</p>
      <ul>
        {filed.map((c) => (
          <li key={c.created_at + c.level}>
            <span>{r.file.levels[c.level].t}</span>
            <span className="rv-dim mono small">{c.recipient}</span>
            <span className="rv-dim small">{fmtDate(c.created_at.slice(0, 10))}</span>
            <span className={`chip ${c.status === "sent" ? "chip-yellow" : ""}`}>{r.file.status[c.status]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** For a rejection that looks valid: what can still be done, and the letter only if they ask for it. */
function ValidCaseSteps({ letterCard, onFile }: { letterCard: React.ReactNode; onFile: () => void }) {
  const { d } = useI18n();
  const r = d.result;
  const [showLetter, setShowLetter] = useState(false);
  return (
    <>
      <div className="stack-8">
        <p className="mono rv-kicker">03 · {r.valid.eyebrow}</p>
        <h2 id="next-h" className="rv-next-h">
          {r.valid.h}
        </h2>
        <p className="rv-next-sub">{r.valid.sub}</p>
      </div>
      <ul className="rv-valid">
        {r.valid.items.map((it, i) => (
          <li key={it.title}>
            <span className="rv-vi">
              <Ic d={[P.file, P.mail, P.phone][i]} className="ic ic-sm" />
            </span>
            <div className="stack-8">
              <p className="u-fw-700">{it.title}</p>
              <p className="small rv-dim">{it.body}</p>
            </div>
          </li>
        ))}
      </ul>
      {!showLetter ? (
        <div className="row u-gap-10">
          <button type="button" className="btn rv-sent-btn" onClick={() => setShowLetter(true)}>
            {r.valid.draft}
          </button>
          <Link className="btn rv-ghost" href="/check">
            {r.valid.another}
          </Link>
        </div>
      ) : (
        <>
          <SendCta onFile={onFile} />
          <div className="rv-paper">{letterCard}</div>
        </>
      )}
    </>
  );
}

/** 03 · The one dark panel: the next step, the letter, sending it, and tracking the reply. */
export function NextStepSection(props: {
  view: CaseView;
  verdict: Verdict;
  p: Plan;
  letter: LetterState;
  nextHead: string;
  nextSub: string;
  sentOn: string | null;
  filed: Filed;
  onFile: (level: Level) => void;
  onSent: () => void;
  onReplied: () => void;
}) {
  const { view, verdict, p, letter, nextHead, nextSub, sentOn, filed, onFile, onSent, onReplied } = props;
  const { d } = useI18n();
  const r = d.result;
  const letterCard = <LetterCard view={view} letter={letter} ombudsmanAvailable={p.ombudsmanAvailable} />;
  const file = () => onFile(letter.level);

  return (
    <section id="sec-next" className="rsec rsec-flat" aria-labelledby="next-h">
      <div className="rv-next">
        {verdict === "valid" ? (
          <ValidCaseSteps letterCard={letterCard} onFile={file} />
        ) : (
          <>
            <div className="stack-8">
              <p className="mono rv-kicker">03 · {r.next.eyebrow}</p>
              <h2 id="next-h" className="rv-next-h">
                {nextHead}
              </h2>
              <p className="rv-next-sub">{nextSub}</p>
            </div>
            <SendCta onFile={file} />
            <div className="rv-paper">{letterCard}</div>
            {p.stage === "not_sent" ? (
              <div className="rv-sent">
                <div className="stack-8">
                  <p className="u-fw-700">{r.next.sentQ}</p>
                  <p className="small rv-dim">{r.next.sentHelp}</p>
                </div>
                <button type="button" className="btn btn-sm rv-sent-btn" onClick={onSent}>
                  <Ic d={P.send} />
                  {r.next.sent}
                </button>
              </div>
            ) : (
              <Tracker view={view} p={p} sentOn={sentOn} onReplied={onReplied} />
            )}
            {filed.length > 0 && <FiledList filed={filed} />}
          </>
        )}
      </div>
    </section>
  );
}
