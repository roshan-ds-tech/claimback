"use client";
import { motion } from "motion/react";
import { EASE_OUT } from "@/components/ui/motion";
import { useI18n } from "@/lib/i18n/client";
import { LANG_LABEL } from "@/lib/i18n/dict";
import { LANGS } from "@/lib/types";

export function LangSwitch({ className = "" }: { className?: string }) {
  const { lang, setLang, d } = useI18n();
  return (
    <div className={`seg nav-seg ${className}`} role="group" aria-label={d.nav.language}>
      {LANGS.map((l) => (
        <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => setLang(l)}>
          {lang === l && (
            <motion.span
              layoutId={`lang-pill-${className}`}
              className="seg-pill"
              transition={{ duration: 0.3, ease: EASE_OUT }}
            />
          )}
          <span className="u-pos-relative">{LANG_LABEL[l]}</span>
        </button>
      ))}
    </div>
  );
}
