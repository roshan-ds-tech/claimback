"use client";
import { useEffect, useRef, useState } from "react";
import { Ic, P } from "@/components/ui/Icons";
import { useSpeech } from "@/components/hooks/useSpeech";
import { useSpeechRecognition } from "@/components/hooks/useSpeechRecognition";
import { useI18n } from "@/lib/i18n/client";
import { MIN_QUESTION_CHARS, useAsk, type Turn } from "./useAsk";

/**
 * "Ask about your policy": type or say a question in English, Kannada or Hindi. The answer comes only from the
 * family's own documents, with the exact lines it relies on; answers can be read aloud.
 */
export function AskPanel({ caseId }: { caseId: string }) {
  const { d, lang } = useI18n();
  const t = d.result.ask;
  const speech = useSpeech(lang);
  const [q, setQ] = useState("");
  const { turns, busy, ask: send } = useAsk(caseId, lang, { busy: t.busy, error: t.error });
  const [speakingId, setSpeakingId] = useState<number | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // Braces matter: scrollIntoView can return a Promise, and an effect may only return a cleanup function.
  useEffect(() => {
    if (turns.length) endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [turns]);

  const ask = (question: string) => {
    if (question.trim().length >= MIN_QUESTION_CHARS && !busy) setQ(""); // clear the box as soon as it's asked
    return send(question);
  };
  /** Read one answer aloud; its button (and only its button) turns into Stop while it plays. */
  const readAloud = (turn: Turn) => {
    if (speech.speaking && speakingId === turn.id) return speech.stop();
    setSpeakingId(turn.id);
    speech.speak(turn.a?.answer ?? "");
  };

  const mic = useSpeechRecognition(lang, (said) => {
    setQ(said);
    if (said.trim().length >= MIN_QUESTION_CHARS) void ask(said);
  });
  const listening = mic.listening;

  return (
    <div className="ask">
      {turns.length === 0 && (
        <div className="ask-chips" role="group" aria-label={t.try}>
          {t.suggestions.map((s) => (
            <button key={s} type="button" className="ask-chip" onClick={() => ask(s)} disabled={busy}>
              {s}
            </button>
          ))}
        </div>
      )}

      {turns.length > 0 && (
        <ol className="ask-log" aria-live="polite">
          {turns.map((x) => (
            <li key={x.id} className="stack-8">
              <p className="ask-q">{x.q}</p>
              {!x.a && !x.error && <p className="ask-wait muted">{t.thinking}</p>}
              {x.error && <p className="ask-err">{x.error}</p>}
              {x.a && (
                <div className={`ask-a ${x.a.found ? "" : "nf"}`}>
                  <p>{x.a.answer}</p>
                  {x.a.citations.length > 0 && (
                    <ul className="ask-cites" aria-label={t.from}>
                      {x.a.citations.map((c, j) => (
                        <li key={j}>
                          <span className="ask-src">
                            <Ic d={P.file} className="ic ic-sm" />
                            {c.label}
                          </span>
                          <q lang="en">{c.quote}</q>
                        </li>
                      ))}
                    </ul>
                  )}
                  {x.a.found && !x.a.verified && <p className="small muted">{t.unverified}</p>}
                  {speech.available && (
                    <button type="button" className="rv-see ask-speak" onClick={() => readAloud(x)}>
                      <Ic d={P.speaker} className="ic ic-sm" />
                      {speech.speaking && speakingId === x.id ? t.stop : t.listen}
                    </button>
                  )}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
      <div ref={endRef} />

      <form
        className="ask-form"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(q);
        }}
      >
        <label htmlFor="ask-input" className="sr-only">
          {t.label}
        </label>
        <input
          id="ask-input"
          className="input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={listening ? t.listening : t.placeholder}
          maxLength={500}
          lang={lang}
          disabled={busy}
        />
        {mic.available && (
          <button
            type="button"
            className={`icon-btn ask-mic ${listening ? "on" : ""}`}
            onClick={mic.toggle}
            aria-pressed={listening}
            aria-label={listening ? t.stopMic : t.mic}
            disabled={busy}
          >
            <Ic d={P.mic} />
          </button>
        )}
        <button
          type="submit"
          className="btn btn-primary btn-sm"
          disabled={busy || q.trim().length < MIN_QUESTION_CHARS}
        >
          {busy ? t.asking : t.ask}
        </button>
      </form>
      <p className="small muted">{t.note}</p>
    </div>
  );
}
