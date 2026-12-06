import en from "./en.json";
import hi from "./hi.json";
import kn from "./kn.json";
import type { Lang } from "@/lib/types";

export type Dict = typeof en;
export const LANG_COOKIE = "cb_lang";
export const LANG_LABEL: Record<Lang, string> = { en: "EN", kn: "ಕನ್ನಡ", hi: "हिंदी" };
export const SPEECH_LANG: Record<Lang, string> = { en: "en-IN", kn: "kn-IN", hi: "hi-IN" };

function merge<T>(base: T, over: unknown): T {
  if (Array.isArray(base))
    return (Array.isArray(over) && over.length === base.length ? base.map((b, i) => merge(b, over[i])) : base) as T;
  if (base && typeof base === "object") {
    const o = (over ?? {}) as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(base)) out[k] = merge(v, o[k]);
    return out as T;
  }
  return (typeof over === typeof base ? over : base) as T;
}

const DICTS: Record<Lang, Dict> = { en, kn: merge(en, kn), hi: merge(en, hi) };

export function isLang(v: unknown): v is Lang {
  return v === "en" || v === "kn" || v === "hi";
}

export function dict(lang: Lang): Dict {
  return DICTS[lang] ?? en;
}

/** Fill {placeholders}. */
export function fmt(s: string, params?: Record<string, string | number>): string {
  if (!params) return s;
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (params[k] !== undefined ? String(params[k]) : m));
}
