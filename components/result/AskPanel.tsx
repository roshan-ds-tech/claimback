"use client";
import { useEffect, useRef, useState } from "react";
import { Ic, P } from "@/components/ui/icons";
import { useSpeech } from "@/components/ui/useSpeech";
import { useI18n } from "@/lib/i18n/client";
import { SPEECH_LANG } from "@/lib/i18n/dict";

type Answer = { found: boolean; answer: string; citations: { id: string; label: string; quote: string }[]; verified: boolean };
type Turn = { q: string; a?: Answer; error?: string };

/** Minimal typing for the browser's speech recognition (Chrome/Edge/Safari prefix it). */
type Recognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
};
const recognitionCtor = (): (new () => Recognition) | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

/**
 * "Ask about your policy": type or say a question in English, Kannada or Hindi. The answer comes only from the
 * family's own documents, with the exact lines it relies on; answers can be read aloud.
 */
export function AskPanel({ caseId }: { caseId: string }) {
  const { d, lang } = useI18n();
  const t = d.result.ask;
  const speech = useSpeech(lang);
  const [q, setQ] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [canListen, setCanListen] = useState(false);
  const rec = useRef<Recognition | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- speech recognition support is only known in the browser
    setCanListen(Boolean(recognitionCtor()));
  }, []);
  // Braces matter: scrollIntoView can return a Promise, and an effect may only return a cleanup function.
  useEffect(() => {
    if (turns.length) endRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [turns]);

  const ask = async (question: string) => {
    const text = question.trim();
    if (text.length < 3 || busy) return;
    setBusy(true);
    setQ("");
    setTurns((ts) => [...ts, { q: text }]);
    try {
      const res = await fetch(`/api/cases/${caseId}/ask`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: text, lang }) });
      const json = await res.json().catch(() => ({}));
      const error = res.ok ? undefined : res.status === 429 || json.error === "busy" ? t.busy : t.error;
      setTurns((ts) => ts.map((x, i) => (i === ts.length - 1 ? { ...x, a: res.ok ? (json as Answer) : undefined, error } : x)));
    } catch {
      setTurns((ts) => ts.map((x, i) => (i === ts.length - 1 ? { ...x, error: t.error } : x)));
    } finally {
      setBusy(false);
    }
  };

  const listen = () => {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    if (listening) return rec.current?.stop();
    const r = new Ctor();
    r.lang = SPEECH_LANG[lang];
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onresult = (e) => {
      const said = e.results[0]?.[0]?.transcript ?? "";
      setQ(said);
      if (said.trim().length >= 3) void ask(said);
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    setListening(true);
    r.start();
  };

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
          {turns.map((x, i) => (
            <li key={i} className="stack-8">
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
                    <button type="button" className="rv-see ask-speak" onClick={() => (speech.speaking ? speech.stop() : speech.speak(x.a!.answer))}>
                      <Ic d={P.speaker} className="ic ic-sm" />
                      {speech.speaking ? t.stop : t.listen}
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
        <input id="ask-input" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={listening ? t.listening : t.placeholder} maxLength={500} lang={lang} disabled={busy} />
        {canListen && (
          <button type="button" className={`icon-btn ask-mic ${listening ? "on" : ""}`} onClick={listen} aria-pressed={listening} aria-label={listening ? t.stopMic : t.mic} disabled={busy}>
            <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3a3 3 0 0 1 3 3v6a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5 11a7 7 0 0 0 14 0M12 18v3" />
            </svg>
          </button>
        )}
        <button type="submit" className="btn btn-primary btn-sm" disabled={busy || q.trim().length < 3}>
          {busy ? t.asking : t.ask}
        </button>
      </form>
      <p className="small muted">{t.note}</p>
    </div>
  );
}
