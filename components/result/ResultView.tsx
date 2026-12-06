"use client";
import { useCallback, useMemo, useState } from "react";
import { useBrowserValue } from "@/components/hooks/useBrowser";
import { findingText, templateExplanation } from "@/lib/content/copy";
import { fileLevelFromSearch } from "@/lib/view/case-ui";
import { useI18n } from "@/lib/i18n/client";
import { letterFactsFrom, sentToCompanyOn } from "@/lib/appeal/letters";
import { plan as makePlan } from "@/lib/engine/deadlines";
import { verdictOrDefault, type CaseView, type Finding, type Level } from "@/lib/types";
import { AskPanel } from "./AskPanel";
import { ComplaintDialog } from "./ComplaintDialog";
import { CaseAside } from "./sections/CaseAside";
import { HelpSection } from "./sections/HelpSection";
import { JumpBar } from "./sections/JumpBar";
import { MeaningSection } from "./sections/MeaningSection";
import { NextStepSection } from "./sections/NextStepSection";
import { ProofViewer } from "./sections/ProofViewer";
import { ReasonsSection } from "./sections/ReasonsSection";
import { VerdictHeader } from "./sections/VerdictHeader";
import { useCaseEvents } from "./useCaseEvents";
import { useLetter } from "./useLetter";

/**
 * The result page. Sections: 01 meaning · 02 reasons (with proof) · 03 next step (letter, sending, tracking) ·
 * 04 ask about your policy · 05 more help. This component holds the state they share; each section renders itself.
 */
export function ResultView({ initial: view }: { initial: CaseView }) {
  const { d, lang } = useI18n();
  const r = d.result;
  const verdict = verdictOrDefault(view.verdict);

  // Explanation in the current language: Gemini's if it was written in this language, otherwise templates.
  const expl = useMemo(() => {
    if (view.explanation && view.language === lang) return view.explanation;
    const facts = {
      claimed_amount: view.claimed_amount,
      approved_amount: view.approved_amount,
      decision: (view.approved_amount ?? 0) > 0 ? ("partial_cut" as const) : ("full_rejection" as const),
    };
    return templateExplanation(verdict, view.findings, facts, view.reason_type ?? "other", lang);
  }, [view, lang, verdict]);

  // At most 3 findings; a valid rejection shows its "valid" findings, otherwise only the ones in the family's favour.
  const shown: Finding[] = useMemo(
    () => (verdict === "valid" ? view.findings : view.findings.filter((f) => f.strength !== "valid")).slice(0, 3),
    [view.findings, verdict],
  );
  const textFor = (f: Finding) => {
    const g = view.language === lang ? expl.reasons.find((x) => x.key === f.key) : null;
    return g ? { title: g.title, body: g.body } : findingText(f, lang);
  };
  const readText = [d.common.verdict[verdict], expl.sentence, expl.meaning, ...shown.map((f) => textFor(f).title)].join(
    ". ",
  );

  // Tracker events, deadlines and the letter.
  const { events, setEvents, addEvent } = useCaseEvents(view);
  const p = makePlan({ rejectionDate: view.rejection_date, events, disputed: view.disputed_amount });
  const sentOn = sentToCompanyOn(events);
  const facts = letterFactsFrom(view, events);
  const letter = useLetter({ view, verdict, lang, facts, initialLevel: p.level });
  const nextHead = r.next[letter.level];
  const nextSub = r.next[`${letter.level}Sub`];

  // Complaint dialog. A reminder email links to ?file=<level>, which opens it at that level until the user acts.
  const linkLevel = useBrowserValue(() => fileLevelFromSearch(window.location.search), null);
  const [dialog, setDialog] = useState<{ open: boolean; level: Level } | null>(null);
  const fileOpen = dialog?.open ?? linkLevel !== null;
  const fileLevel = dialog?.level ?? linkLevel ?? letter.level;
  const openFile = (level: Level) => setDialog({ open: true, level });
  const [filed, setFiled] = useState(view.complaints ?? []);

  const [viewer, setViewer] = useState<Finding | null>(null);
  const closeViewer = useCallback(() => setViewer(null), []);

  return (
    <div className="rv">
      <VerdictHeader view={view} verdict={verdict} sentence={expl.sentence} readText={readText} />
      <JumpBar
        verdict={verdict}
        nextHead={nextHead}
        daysLeft={p.stage === "waiting_company" ? p.next.daysLeft : null}
      />

      <div className="wrap rv-body">
        <div className="rv-main">
          <MeaningSection meaning={expl.meaning} terms={expl.terms} />
          <ReasonsSection view={view} verdict={verdict} shown={shown} textFor={textFor} onSeeLine={setViewer} />
          <NextStepSection
            view={view}
            verdict={verdict}
            p={p}
            letter={letter}
            nextHead={nextHead}
            nextSub={nextSub}
            sentOn={sentOn}
            filed={filed}
            onFile={openFile}
            onSent={() => addEvent("sent_to_company")}
            onReplied={async () => {
              await addEvent("reply_received");
              letter.makeLetter("bima_bharosa", letter.letterLang);
              openFile("bima_bharosa");
            }}
          />
          <section id="sec-ask" className="rsec" aria-labelledby="ask-h">
            <p className="rsec-n mono">04</p>
            <div className="stack-16">
              <div className="stack-8">
                <h2 id="ask-h" className="rsec-h">
                  {r.ask.h}
                </h2>
                <p className="small muted">{r.ask.sub}</p>
              </div>
              <AskPanel caseId={view.id} />
            </div>
          </section>
          <HelpSection view={view} verdict={verdict} ombudsmanAvailable={p.ombudsmanAvailable} />
          <p className="small muted rv-disc">{d.common.disclaimer}</p>
        </div>
        <CaseAside view={view} />
      </div>

      <ComplaintDialog
        open={fileOpen}
        onClose={() => setDialog({ open: false, level: fileLevel })}
        view={view}
        verdict={verdict}
        initialLevel={fileLevel}
        ombudsmanAvailable={p.ombudsmanAvailable}
        lang={letter.letterLang}
        facts={facts}
        currentBody={letter.body}
        currentLevel={letter.level}
        onFiled={(evs, c) => {
          setEvents(evs);
          setFiled((f) => [c, ...f]);
        }}
        onSampleFiled={(type) => addEvent(type)}
      />
      <ProofViewer view={view} finding={viewer} onClose={closeViewer} />
    </div>
  );
}
