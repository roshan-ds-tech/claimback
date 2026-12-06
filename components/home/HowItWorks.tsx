"use client";
import { motion, useInView, useReducedMotion, useScroll, useSpring } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Ic, P, VerdictBadge } from "@/components/ui/Icons";
import { useI18n } from "@/lib/i18n/client";
import { EASE_OUT } from "@/components/ui/motion";
import { SectionHead } from "./SectionHead";
import { TypingLines } from "@/components/ui/TypingLines";

/** Replays a demo every `ms` while it is on screen; under reduced motion it shows the final frame once. */
function useLoop(ms: number) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.5 });
  const reduce = useReducedMotion();
  const [run, setRun] = useState(0);
  // Restart the demo each time it comes into view (state adjusted during render, as React recommends).
  const [wasInView, setWasInView] = useState(false);
  if (inView !== wasInView) {
    setWasInView(inView);
    if (inView && !reduce) setRun((r) => r + 1);
  }
  useEffect(() => {
    if (!inView || reduce) return;
    const t = setInterval(() => setRun((r) => r + 1), ms);
    return () => clearInterval(t);
  }, [inView, reduce, ms]);
  return { ref, run, reduce: Boolean(reduce), active: inView };
}

/** Step 1 demo: the letter drops into the upload box and the bar fills. */
function UploadDemo() {
  const { d } = useI18n();
  const { ref, run, reduce } = useLoop(6000);
  return (
    <div ref={ref} className="hdemo">
      <div key={run} className="drop">
        <motion.div
          className="drop-doc"
          initial={reduce ? false : { y: -60, opacity: 0, rotate: -8 }}
          animate={{ y: 0, opacity: 1, rotate: -3 }}
          transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.2 }}
        >
          <div className="bars">
            <span className="u-w-70pct u-h-6" />
            <span className="u-w-90pct u-h-6" />
            <span className="u-w-55pct u-h-6" />
          </div>
          <span className="drop-hl" />
          <div className="bars">
            <span className="u-w-80pct u-h-6" />
          </div>
        </motion.div>
        <div className="drop-file">
          <div className="row-between small u-gap-8">
            <span className="mono u-fs-13">rejection-letter.jpg</span>
            <motion.span
              className="mono u-fs-13"
              initial={reduce ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 2.1 }}
            >
              <Ic d={P.check} className="ic ic-sm" />
            </motion.span>
          </div>
          <div className="progress" aria-hidden="true">
            <motion.span
              initial={reduce ? false : { width: "0%" }}
              animate={{ width: "100%" }}
              transition={{ duration: 1.2, ease: "easeInOut", delay: 0.8 }}
              className="u-d-block"
            />
          </div>
          <p className="label muted u-fw-500">
            {d.check.slots[0].tag} · {d.check.privacy.split(".")[0]}.
          </p>
        </div>
      </div>
    </div>
  );
}

/** Step 2 demo: a scan passes over the letter, then our engine ticks off three checks. */
function CheckDemo() {
  const { d } = useI18n();
  const t = d.home.how;
  const { ref, run, reduce } = useLoop(6000);
  const rows = [
    [t.foundReason, t.foundReasonV],
    [t.foundLine, t.foundLineV],
    [t.foundRule, t.foundRuleV],
  ];
  return (
    <div ref={ref} className="hdemo">
      <div key={run} className="stack-12">
        <div className="mini-letter">
          {!reduce && (
            <motion.span
              className="mini-scan"
              initial={{ top: "-20%" }}
              animate={{ top: "110%" }}
              transition={{ duration: 1.4, ease: "easeInOut" }}
            />
          )}
          <div className="bars">
            <span className="u-w-86pct u-h-6" />
          </div>
          <p className="small u-lh-1-5" lang="en">
            …repudiated under{" "}
            <motion.span
              className="mini-hl"
              initial={reduce ? false : { backgroundSize: "0% 100%" }}
              animate={{ backgroundSize: "100% 100%" }}
              transition={{ duration: 0.6, delay: 1.1 }}
            >
              Clause 4.1
            </motion.span>{" "}
            for non-disclosure…
          </p>
          <div className="bars">
            <span className="u-w-64pct u-h-6" />
          </div>
        </div>
        <ul className="stack-8">
          {rows.map(([k, v], i) => (
            <motion.li
              key={k}
              className="tick-row"
              initial={reduce ? false : { opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, ease: EASE_OUT, delay: 1.6 + i * 0.45 }}
            >
              <span className="tick">
                <Ic d={P.check} className="ic ic-sm" />
              </span>
              <span className="small">
                <b>{k}</b> {v}
              </span>
            </motion.li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** Step 3 demo: the verdict stamps and the appeal letter writes itself. */
function AppealDemo() {
  const { d } = useI18n();
  const t = d.home.how;
  const { ref, run, reduce } = useLoop(6000);
  return (
    <div ref={ref} className="hdemo">
      <div key={run} className="stack-12">
        <motion.div
          className="u-self-flex-start"
          initial={reduce ? false : { scale: 1.3, rotate: -10, opacity: 0 }}
          animate={{ scale: 1, rotate: -3, opacity: 1 }}
          transition={{ duration: 0.45, ease: EASE_OUT, delay: 0.3 }}
        >
          <VerdictBadge v="strong" label={d.common.verdict.strong} />
        </motion.div>
        <div className="mini-letter">
          <p className="label">{t.appeal}</p>
          <TypingLines widths={["62%", "94%", "88%", "70%"]} delay={0.9} step={0.28} duration={0.45} />
          <motion.div
            className="row u-gap-6 u-mt-4"
            initial={reduce ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 2.2 }}
          >
            <span className="chip chip-yellow">{t.pdf}</span>
            <span className="chip">{t.email}</span>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

/**
 * How it works: three step cards on a rail that fills as you scroll.
 * Each card plays a short, looping demo of that step while it is on screen.
 */
export function HowItWorks() {
  const { d } = useI18n();
  const t = d.home.how;
  const rowRef = useRef<HTMLOListElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: rowRef, offset: ["start 0.85", "end 0.55"] });
  const fill = useSpring(scrollYProgress, { stiffness: 120, damping: 24 });
  const demos = [<UploadDemo key="u" />, <CheckDemo key="c" />, <AppealDemo key="a" />];

  return (
    <section id="how" className="section" aria-labelledby="how-h">
      <div className="wrap">
        <div className="row-between u-items-end u-mb-56">
          <SectionHead id="how-h" eyebrow={t.eyebrow} title={t.h2} />
          <p className="small muted u-maxw-34ch">{t.lead}</p>
        </div>

        <div className="hrail" aria-hidden="true">
          <motion.span style={{ scaleX: reduce ? 1 : fill }} />
        </div>
        <ol className="hsteps" ref={rowRef}>
          {t.steps.map((s, i) => (
            <motion.li
              key={s.title}
              className="hstep"
              initial={reduce ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-60px" }}
              transition={{ duration: 0.55, ease: EASE_OUT, delay: i * 0.1 }}
            >
              <div className="hstep-top">
                <span className="hnum">{String(i + 1).padStart(2, "0")}</span>
                <span className="mono hsec">{["≈ 5 s", "≈ 15 s", "≈ 10 s"][i]}</span>
              </div>
              {demos[i]}
              <div className="stack-8">
                <h3 className="hstep-t">{s.title}</h3>
                <p className="muted u-fs-17 u-lh-1-55">{s.body}</p>
              </div>
            </motion.li>
          ))}
        </ol>
      </div>
    </section>
  );
}
