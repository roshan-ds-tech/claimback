"use client";
import { useCallback, useEffect, useState } from "react";
import { SPEECH_LANG } from "@/lib/i18n/dict";
import type { Lang } from "@/lib/types";

/** Read aloud with the browser's speechSynthesis. `available` is false when no voice exists for the language. */
export function useSpeech(lang: Lang) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const want = SPEECH_LANG[lang].toLowerCase();
    const pick = () => {
      const vs = window.speechSynthesis.getVoices();
      setVoice(
        vs.find((v) => v.lang.toLowerCase().replace("_", "-") === want) ??
          vs.find((v) => v.lang.toLowerCase().startsWith(lang)) ??
          null,
      );
    };
    pick();
    window.speechSynthesis.addEventListener("voiceschanged", pick);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", pick);
      window.speechSynthesis.cancel();
    };
  }, [lang]);
  const speak = useCallback(
    (text: string) => {
      if (!voice) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.voice = voice;
      u.lang = SPEECH_LANG[lang];
      u.rate = 0.95;
      u.onend = () => setSpeaking(false);
      u.onerror = () => setSpeaking(false);
      setSpeaking(true);
      window.speechSynthesis.speak(u);
    },
    [voice, lang],
  );
  const stop = useCallback(() => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }, []);
  return { available: Boolean(voice), speaking, speak, stop };
}
