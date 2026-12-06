"use client";
import { useRef, useState } from "react";
import { SPEECH_LANG } from "@/lib/i18n/dict";
import type { Lang } from "@/lib/types";
import { useBrowserValue } from "./useBrowser";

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
  const w = window as unknown as {
    SpeechRecognition?: new () => Recognition;
    webkitSpeechRecognition?: new () => Recognition;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

/** Speak instead of typing: one phrase in the page language, handed to `onHeard`. Tap again to stop. */
export function useSpeechRecognition(lang: Lang, onHeard: (text: string) => void) {
  const available = useBrowserValue(() => Boolean(recognitionCtor()), false); // only the browser knows
  const [listening, setListening] = useState(false);
  const current = useRef<Recognition | null>(null);

  const toggle = () => {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    if (listening) return current.current?.stop();
    const r = new Ctor();
    r.lang = SPEECH_LANG[lang];
    r.interimResults = false;
    r.maxAlternatives = 1;
    r.onresult = (e) => onHeard(e.results[0]?.[0]?.transcript ?? "");
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    current.current = r;
    setListening(true);
    r.start();
  };

  return { available, listening, toggle };
}
