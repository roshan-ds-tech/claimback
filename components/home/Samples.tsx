"use client";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { Ic, P, VerdictBadge } from "@/components/ui/Icons";
import { useI18n } from "@/lib/i18n/client";
import type { Verdict } from "@/lib/types";
import { EASE_OUT } from "@/components/ui/motion";
import { SectionHead } from "./SectionHead";

export type SampleCard = {
  slug: Verdict;
  title: string;
  who: string;
  clause: string;
  amount: string;
  pdf: string;
  sentence: string;
  reason: string;
  quote: string;
};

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
  // Arrow keys move the selection and the focus together (roving tabindex).
  const select = (i: number) => {
    setSa(i);
    document.getElementById(`stab-${i}`)?.focus();
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    select((sa + (e.key === "ArrowRight" ? 1 : cards.length - 1)) % cards.length);
  };
  const swap = reduce
    ? {}
    : { initial: { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -12 } };

  return (
    <section className="section" aria-labelledby="samples-h" id="samples">
      <div className="wrap">
        <div className="row-between u-items-end u-mb-40">
          <SectionHead id="samples-h" eyebrow={t.eyebrow} title={t.h2} />
          <p className="small muted u-maxw-34ch">{t.sub}</p>
        </div>

        <div className="sstage">
          <div className="stabs" role="tablist" aria-label={t.tabs} onKeyDown={onKey}>
            {cards.map((x, i) => (
              <button
                key={x.slug}
                type="button"
                role="tab"
                id={`stab-${i}`}
                aria-controls="spanel"
                aria-selected={sa === i}
                tabIndex={sa === i ? 0 : -1}
                onClick={() => setSa(i)}
              >
                {sa === i && (
                  <motion.span
                    layoutId="stab-pill"
                    className="stab-pill"
                    transition={{ duration: 0.32, ease: EASE_OUT }}
                  />
                )}
                <span className="u-pos-relative" lang="en">
                  {x.title}
                </span>
              </button>
            ))}
          </div>

          <div className="sgrid" role="tabpanel" id="spanel" aria-labelledby={`stab-${sa}`}>
            <AnimatePresence mode="wait">
              <motion.div
                key={`l-${c.slug}`}
                className="sletter"
                lang="en"
                transition={{ duration: 0.4, ease: EASE_OUT }}
                {...swap}
              >
                <div className="row u-gap-10 u-flexwrap-nowrap">
                  <span className="org-mark u-w-34 u-h-34">
                    <Ic d={P.bank} className="ic ic-sm" />
                  </span>
                  <div>
                    <p className="label">Suraksha Health (demo)</p>
                    <p className="label muted u-fw-500">{c.who}</p>
                  </div>
                </div>
                <div className="bars">
                  <span className="u-w-92pct" />
                  <span className="u-w-74pct" />
                </div>
                <p className="u-fs-17 u-lh-1-65">
                  <span className="hl">{c.clause}</span>
                </p>
                <div className="bars">
                  <span className="u-w-84pct" />
                  <span className="u-w-50pct" />
                </div>
                <p className="label muted mono u-fw-500">{c.amount}</p>
              </motion.div>
            </AnimatePresence>

            <div className="sarrow" aria-hidden="true">
              <span className="sflow" />
              <span className="sbadge mono">R1–R8</span>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={`r-${c.slug}`}
                className="sresult"
                transition={{ duration: 0.4, ease: EASE_OUT, delay: reduce ? 0 : 0.12 }}
                {...swap}
              >
                <motion.div
                  initial={reduce ? false : { scale: 1.25, rotate: -8, opacity: 0 }}
                  animate={{ scale: 1, rotate: -3, opacity: 1 }}
                  transition={{ duration: 0.48, ease: EASE_OUT, delay: reduce ? 0 : 0.35 }}
                  className="u-self-flex-start"
                >
                  <VerdictBadge v={c.slug} label={d.common.verdict[c.slug]} size="lg" />
                </motion.div>
                <p className="sline">{c.sentence}</p>
                {c.reason && (
                  <div className="sreason">
                    <p className="label u-c-accent">01 · {c.reason}</p>
                    {c.quote && (
                      <p className="small u-op-0-75" lang="en">
                        “{c.quote}”
                      </p>
                    )}
                  </div>
                )}
                <div className="row u-gap-12 u-mt-auto">
                  <Link className="btn btn-primary sbtn" href={`/case/sample-${c.slug}`}>
                    {t.open}
                    <Ic d={P.arrow} />
                  </Link>
                  <a className="link small u-c-band-text" href={c.pdf} download>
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
