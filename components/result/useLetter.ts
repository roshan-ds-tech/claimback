"use client";
import { useState } from "react";
import { templateLetter, type LetterFacts } from "@/lib/appeal/letters";
import type { CaseView, Lang, Level, Verdict } from "@/lib/types";

/** The appeal letter being edited: its level, language and text, and rewriting it for another level or language. */
export function useLetter({
  view,
  verdict,
  lang,
  facts,
  initialLevel,
}: {
  view: CaseView;
  verdict: Verdict;
  lang: Lang;
  facts: LetterFacts;
  initialLevel: Level;
}) {
  const [level, setLevel] = useState<Level>(initialLevel);
  const [letterLang, setLetterLang] = useState<Lang>(lang);
  const template = (lv: Level, lg: Lang) =>
    templateLetter({ level: lv, lang: lg, verdict, facts, findings: view.findings });
  const [body, setBody] = useState(() =>
    view.letter && view.letter.language === lang && view.letter.level === initialLevel
      ? view.letter.body
      : template(initialLevel, lang),
  );
  const [making, setMaking] = useState(false);

  /** Samples use templates; real cases ask the server (Gemini), falling back to the template. */
  const makeLetter = async (lv: Level, lg: Lang) => {
    setLevel(lv);
    setLetterLang(lg);
    if (view.is_sample) {
      setBody(template(lv, lg));
      return;
    }
    setMaking(true);
    try {
      const res = await fetch(`/api/cases/${view.id}/letter`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ level: lv, language: lg }),
      });
      if (!res.ok) throw new Error();
      setBody((await res.json()).body);
    } catch {
      setBody(template(lv, lg));
    } finally {
      setMaking(false);
    }
  };

  return { level, letterLang, body, setBody, making, makeLetter };
}
export type LetterState = ReturnType<typeof useLetter>;
