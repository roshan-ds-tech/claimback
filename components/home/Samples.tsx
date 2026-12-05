"use client";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Accent } from "@/components/ui/Accent";
import { Ic, P, VerdictBadge } from "@/components/ui/icons";
import { useI18n } from "@/lib/i18n/client";
import type { Verdict } from "@/lib/types";

export type SampleCard = { slug: Verdict; title: string; who: string; clause: string; amount: string; pdf: string; sentence: string; reason: string; quote: string };
const ease = [0.22, 1, 0.36, 1] as const;

/**
 * Sample cases as a black "letter in → verdict out" stage.
 * Tabs pick a case; the letter slides in on the left, the engine's verdict stamps on the right.
 */
export function Samples({ cards }: { cards: SampleCard[] }) {
  const { d } = useI18n();
  const t = d.home.samples;
  const reduce = useReducedMotion();
  const [sa, setSa] = useState(0);
  const c = cards[sa];
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); setSa((sa + 1) % 3); }
    if (e.key === "ArrowLeft") { e.preventDefault(); setSa((sa + 2) % 3); }
  };
  const swap = reduce ? {} : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -12 } };

  return (
    <section className="section" aria-labelledby="samples-h" id="samples">
      <div className="wrap">
        <div className="row-between" style={{ alignItems: "end", marginBottom: 40 }}>
          <div className="sec-head" style={{ marginBottom: 0 }}>
            <p className="eyebrow">{t.eyebrow}</p>
            <h2 id="samples-h" className="h2"><Accent text={t.h2} /></h2>
          </div>
          <p className="small muted" style={{ maxWidth: "34ch" }}>{t.sub}</p>
        </div>

        <div className="sstage">
          <div className="stabs" role="tablist" aria-label={t.tabs} onKeyDown={onKey}>
            {cards.map((x, i) => (
              <button key={x.slug} type="button" role="tab" id={`stab-${i}`} aria-controls="spanel" aria-selected={sa === i} tabIndex={sa === i ? 0 : -1} onClick={() => setSa(i)}>
                {sa === i && <motion.span layoutId="stab-pill" className="stab-pill" transition={{ duration: 0.32, ease }} />}
                <span style={{ position: "relative" }} lang="en">{x.title}</span>
              </button>
            ))}
          </div>

          <div className="sgrid" role="tabpanel" id="spanel" aria-labelledby={`stab-${sa}`}>
            <AnimatePresence mode="wait">
              <motion.div key={`l-${c.slug}`} className="sletter" lang="en" transition={{ duration: 0.4, ease }} {...swap}>
                <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}>
                  <span className="org-mark" style={{ width: 34, height: 34 }}><Ic d={P.bank} className="ic ic-sm" /></span>
                  <div>
                    <p className="label">Suraksha Health (demo)</p>
                    <p className="label muted" style={{ fontWeight: 500 }}>{c.who}</p>
                  </div>
                </div>
                <div className="bars"><span style={{ width: "92%" }} /><span style={{ width: "74%" }} /></div>
                <p style={{ fontSize: 17, lineHeight: 1.65 }}><span className="hl">{c.clause}</span></p>
                <div className="bars"><span style={{ width: "84%" }} /><span style={{ width: "50%" }} /></div>
                <p className="label muted mono" style={{ fontWeight: 500 }}>{c.amount}</p>
              </motion.div>
            </AnimatePresence>

            <div className="sarrow" aria-hidden="true">
              <span className="sflow" />
              <span className="sbadge mono">R1–R8</span>
            </div>

            <AnimatePresence mode="wait">
              <motion.div key={`r-${c.slug}`} className="sresult" transition={{ duration: 0.4, ease, delay: reduce ? 0 : 0.12 }} {...swap}>
                <motion.div initial={reduce ? false : { scale: 1.25, rotate: -8, opacity: 0 }} animate={{ scale: 1, rotate: -3, opacity: 1 }} transition={{ duration: 0.48, ease, delay: reduce ? 0 : 0.35 }} style={{ alignSelf: "flex-start" }}>
                  <VerdictBadge v={c.slug} label={d.common.verdict[c.slug]} size="lg" />
                </motion.div>
                <p className="sline">{c.sentence}</p>
                {c.reason && (
                  <div className="sreason">
                    <p className="label" style={{ color: "var(--accent)" }}>01 · {c.reason}</p>
                    {c.quote && <p className="small" style={{ opacity: 0.75 }} lang="en">“{c.quote}”</p>}
                  </div>
                )}
                <div className="row" style={{ gap: 12, marginTop: "auto" }}>
                  <Link className="btn btn-primary sbtn" href={`/case/sample-${c.slug}`}>{t.open}<Ic d={P.arrow} /></Link>
                  <a className="link small" style={{ color: "var(--band-text)" }} href={c.pdf} download>
                    <Ic d={P.download} className="ic ic-sm" />
                    {t.download}
                  </a>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
