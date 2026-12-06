"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { useStoredString } from "@/components/hooks/useBrowser";
import type { Lang } from "@/lib/types";
import { LANG_COOKIE, dict, isLang, type Dict } from "./dict";

type Ctx = { lang: Lang; d: Dict; setLang: (l: Lang) => void };
const I18n = createContext<Ctx>({ lang: "en", d: dict("en"), setLang: () => {} });

/**
 * The page language: the one just picked, else the one saved in this browser (it wins over the cookie, e.g. after
 * cookies were cleared), else the server's (from the cookie).
 */
export function I18nProvider({ initial, children }: { initial: Lang; children: React.ReactNode }) {
  const router = useRouter();
  const [saved, save] = useStoredString(LANG_COOKIE);
  const [picked, setPicked] = useState<Lang | null>(null);
  const lang = picked ?? (isLang(saved) ? saved : initial);

  // When it differs from what the server rendered: update <html lang>, the cookie, and re-render server components.
  useEffect(() => {
    if (lang === initial) return;
    document.documentElement.lang = lang;
    document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`;
    router.refresh();
  }, [lang, initial, router]);

  const setLang = (l: Lang) => {
    setPicked(l);
    save(l);
  };

  return <I18n.Provider value={{ lang, d: dict(lang), setLang }}>{children}</I18n.Provider>;
}

export function useI18n() {
  return useContext(I18n);
}
