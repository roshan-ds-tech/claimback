"use client";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useId, useState } from "react";
import { Accent } from "@/components/ui/Accent";
import { Ic, P } from "@/components/ui/icons";
import { useI18n } from "@/lib/i18n/client";
import { LINKS } from "@/lib/links";

const ease = [0.22, 1, 0.36, 1] as const;

/**
 * FAQ as an animated accordion (21st.dev-style FAQ pattern, rebuilt locally):
 * numbered rows, a plus that turns into a cross, height animated with motion, one row open at a time.
 * Accessible: each question is a button with aria-expanded / aria-controls; answers are labelled regions.
 */
export function Faq() {
  const { d } = useI18n();
  const t = d.home.faq;
  const reduce = useReducedMotion();
  const [open, setOpen] = useState<number | null>(0);
  const base = useId();
  return (
    <section className="section" aria-labelledby="faq-h">
      <div className="wrap faq2">
        <div className="stack-24 faq2-side">
          <div className="sec-head" style={{ marginBottom: 0 }}>
            <p className="eyebrow">{t.eyebrow}</p>
            <h2 id="faq-h" className="h2"><Accent text={t.h2} /></h2>
          </div>
          <div className="faq-help">
            <span className="ic-box yellow" style={{ borderRadius: "50%" }}><Ic d={P.phone} /></span>
            <div className="stack-8">
              <p style={{ fontWeight: 700 }}>{t.sub}</p>
              <a className="link small" style={{ color: "inherit" }} href={LINKS.nalsa.href} target="_blank" rel="noopener noreferrer">{LINKS.nalsa.label}<Ic d={P.ext} className="ic ic-sm" /></a>
            </div>
          </div>
        </div>
        <ul className="faq-list">
          {t.items.map((it, i) => {
            const isOpen = open === i;
            const qid = `${base}-q${i}`, aid = `${base}-a${i}`;
            return (
              <li key={it.q} className={`faq-item ${isOpen ? "open" : ""}`}>
                <h3 style={{ margin: 0 }}>
                  <button type="button" id={qid} aria-expanded={isOpen} aria-controls={aid} onClick={() => setOpen(isOpen ? null : i)} className="faq-q">
                    <span className="faq-n mono">{String(i + 1).padStart(2, "0")}</span>
                    <span className="faq-t">{it.q}</span>
                    <motion.span className="faq-plus" aria-hidden="true" animate={{ rotate: isOpen ? 45 : 0 }} transition={{ duration: reduce ? 0 : 0.32, ease }}>
                      <Ic d={P.plus} />
                    </motion.span>
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      key="a"
                      id={aid}
                      role="region"
                      aria-labelledby={qid}
                      initial={reduce ? false : { height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={reduce ? undefined : { height: 0, opacity: 0 }}
                      transition={{ duration: 0.36, ease }}
                      style={{ overflow: "hidden" }}
                    >
                      <motion.p className="faq-a" initial={reduce ? false : { y: -6 }} animate={{ y: 0 }} transition={{ duration: 0.36, ease }}>{it.a}</motion.p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
