"use client";
import { useState } from "react";
import { useI18n } from "@/lib/i18n/client";

/** 01 · What the insurer's letter means, with tap-to-explain jargon words. */
export function MeaningSection({ meaning, terms }: { meaning: string; terms: { word: string; meaning: string }[] }) {
  const { d } = useI18n();
  const r = d.result;
  const [term, setTerm] = useState<number | null>(null);

  return (
    <section id="sec-meaning" className="rsec" aria-labelledby="mean-h">
      <p className="rsec-n mono">01</p>
      <div className="stack-16">
        <h2 id="mean-h" className="rsec-h">
          {r.meaningH}
        </h2>
        <p className="rv-meaning">{meaning}</p>
        {terms.length > 0 && (
          <div className="stack-12 rv-terms">
            <p className="label muted">{r.termsHelp}</p>
            <div className="row u-gap-8">
              {terms.map((tm, i) => (
                <button
                  key={tm.word}
                  type="button"
                  className="term-chip"
                  aria-pressed={term === i}
                  onClick={() => setTerm(term === i ? null : i)}
                >
                  {tm.word}
                </button>
              ))}
            </div>
            <div aria-live="polite">
              {term !== null && terms[term] && (
                <p className="rv-term fade-up">
                  <b>{terms[term].word}</b> = {terms[term].meaning}
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
