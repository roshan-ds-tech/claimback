"use client";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import type { Lang } from "../types";
import { LANG_COOKIE, dict, isLang, type Dict } from "./dict";

type Ctx = { lang: Lang; d: Dict; setLang: (l: Lang) => void };
const I18n = createContext<Ctx>({ lang: "en", d: dict("en"), setLang: () => {} });

export function I18nProvider({ initial, children }: { initial: Lang; children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initial);
  const router = useRouter();

  const setLang = (l: Lang) => {
    setLangState(l);
    document.documentElement.lang = l;
    document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
    try {
      localStorage.setItem(LANG_COOKIE, l);
    } catch {}
    router.refresh(); // re-render server components in the new language
  };

  // A choice saved in this browser wins over the cookie (e.g. after cookies were cleared).
  useEffect(() => {
    try {
      const saved = localStorage.getItem(LANG_COOKIE);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing from browser storage once on mount
      if (isLang(saved) && saved !== initial) setLang(saved);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run once on mount; later changes come from setLang
  }, []);

  return <I18n.Provider value={{ lang, d: dict(lang), setLang }}>{children}</I18n.Provider>;
}

export function useI18n() {
  return useContext(I18n);
}
