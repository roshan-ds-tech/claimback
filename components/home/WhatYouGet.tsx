"use client";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { Ic, P, VerdictBadge } from "@/components/ui/Icons";
import { Marker } from "@/components/ui/Marker";
import { RevealLines } from "@/components/ui/Reveal";
import { useI18n } from "@/lib/i18n/client";
import { LANG_LABEL } from "@/lib/i18n/dict";
import type { Verdict } from "@/lib/types";
import { EASE_OUT } from "@/components/ui/motion";
import { TypingLines } from "@/components/ui/TypingLines";

/** The example amount shown with each verdict ("paid / claimed", or what was not covered). */
const demoAmount = (v: Verdict, notCovered: string) =>
  ({ strong: "₹1,85,000 / ₹1,85,000", worth: "₹45,000 / ₹2,10,000", valid: `₹95,000 · ${notCovered.toLowerCase()}` })[
    v
  ];
/** Each example verdict shows for this long. */
const CYCLE_MS = 2400;

const VERDICTS: Verdict[] = ["strong", "worth", "valid"];

/** Verdict card: the three outcomes cycle every 2.4 s, the money line stays. */
function VerdictCycle() {
  const { d } = useI18n();
  const reduce = useReducedMotion();
  const [i, setI] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setI((x) => (x + 1) % VERDICTS.length), CYCLE_MS);
    return () => clearInterval(t);
  }, [reduce]);
  const v = VERDICTS[i];
  return (
    <div className="mini stack-12 u-maxw-420">
      <motion.div
        key={v}
        initial={reduce ? false : { opacity: 0, scale: 1.12, rotate: -4 }}
        animate={{ opacity: 1, scale: 1, rotate: 0 }}
        transition={{ duration: 0.48, ease: EASE_OUT }}
      >
        <VerdictBadge v={v} label={d.common.verdict[v]} />
      </motion.div>
      <div className="rbar u-h-12">
        <span className="paid u-tr-width" style={{ width: v === "worth" ? "78%" : "0%" }} />
        <span
          className={`${v === "valid" ? "cut-grey" : "cut"} u-tr-width`}
          style={{ width: v === "worth" ? "22%" : "100%" }}
        />
      </div>
      <p className="label muted mono u-fw-500">{demoAmount(v, d.result.notCovered)}</p>
    </div>
  );
}

/** Letter card: lines "type" in once the card is in view. */
function Typing({ channels }: { channels: readonly string[] }) {
  return (
    <div className="mini u-maxw-360">
      <p className="label u-mb-12" lang="en">
        To the Grievance Officer,
      </p>
      <TypingLines widths={["58%", "92%", "86%", "96%", "70%", "40%"]} delay={0.2} step={0.18} duration={0.5} inView />
      <div className="row u-gap-8 u-mt-14">
        {channels.map((c, i) => (
          <span key={c} className={i === 0 ? "chip chip-yellow" : "chip"}>
            {c}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Deadline card: a tiny month with the sent day and the reply-due day. */
function Calendar({ due }: { due: string }) {
  const days = Array.from({ length: 21 }, (_, i) => i + 1);
  return (
    <div className="stack-12 u-maxw-300">
      <div className="cal" aria-hidden="true">
        {days.map((n) => (
          <span key={n} className={n === 5 ? "sent" : n === 19 ? "on" : ""}>
            {n}
          </span>
        ))}
      </div>
      <p className="mono u-fs-14 u-c-band-muted">
        <span className="u-c-accent">●</span> {due} · 19 Dec
      </p>
    </div>
  );
}

/** "What you get" as a bento of six live cards (replaces the boxed feature list). */
export function WhatYouGet() {
  const { d, lang } = useI18n();
  const t = d.home.bento;
  return (
    <section className="section u-pt-48" aria-labelledby="get-h">
      <div className="wrap">
        <div className="sec-head">
          <p className="eyebrow">{t.eyebrow}</p>
          <RevealLines
            as="h2"
            className="h2"
            lines={[
              <span key="a" id="get-h">
                {t.h2a}
              </span>,
              <span key="b">
                <span className="serif-i">{t.h2b}</span>
              </span>,
            ]}
          />
          <p className="lead">{t.lead}</p>
        </div>
        <div className="bento">
          <motion.article
            className="cardx c-4"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
          >
            <h3 className="ct2">{t.c1t}</h3>
            <p className="cd">{t.c1d}</p>
            <div className="stage2">
              <VerdictCycle />
            </div>
          </motion.article>
          <motion.article
            className="cardx c-2 dark"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.08 }}
          >
            <h3 className="ct2">{t.c4t}</h3>
            <p className="cd">{t.c4d}</p>
            <div className="stage2">
              <Calendar due={t.c4due} />
            </div>
          </motion.article>
          <motion.article
            className="cardx c-3"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
          >
            <h3 className="ct2">{t.c2t}</h3>
            <p className="cd">{t.c2d}</p>
            <div className="stage2">
              <div className="mini stack-8" lang="en">
                <p className="u-fs-17 u-lh-1-6">
                  “<Marker delay={0.4}>Policy start date: 12 March 2020.</Marker> Renewed without break.”
                </p>
                <p className="label muted row u-gap-6 u-fw-500">
                  <Ic d={P.file} className="ic ic-sm" />
                  Your policy · page 1
                </p>
              </div>
            </div>
          </motion.article>
          <motion.article
            className="cardx c-3 white"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.08 }}
          >
            <h3 className="ct2">{t.c3t}</h3>
            <p className="cd">{t.c3d}</p>
            <div className="stage2">
              <Typing channels={t.channels} />
            </div>
          </motion.article>
          <motion.article
            className="cardx c-3 yellow u-minh-220"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
          >
            <h3 className="ct2">{t.c5t}</h3>
            <p className="cd">{t.c5d}</p>
            <div className="stage2 row u-gap-8">
              {(["en", "kn", "hi"] as const).map((l) => (
                <span
                  key={l}
                  lang={l}
                  className="chip"
                  style={{
                    background: l === lang ? "var(--accent-ink)" : "transparent",
                    color: l === lang ? "var(--accent)" : "var(--accent-ink)",
                    borderColor: "var(--accent-ink)",
                    minHeight: 40,
                    padding: "0 16px",
                    fontSize: 16,
                  }}
                >
                  {LANG_LABEL[l]}
                </span>
              ))}
              <span className="chip u-bg-transparent u-c-accent-ink u-bc-accent-ink u-minh-40">
                <Ic d={P.speaker} className="ic ic-sm" />
              </span>
            </div>
          </motion.article>
          <motion.article
            className="cardx c-3 white u-minh-220"
            initial={{ opacity: 0, y: 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.08 }}
          >
            <h3 className="ct2">{t.c6t}</h3>
            <p className="cd">{t.c6d}</p>
            <div className="stage2 row mono u-gap-10 u-fs-14 u-c-muted">
              <span>R1</span>
              <span>R2</span>
              <span>R3</span>
              <span>R4</span>
              <span>R5</span>
              <span>R6</span>
              <span>R7</span>
              <span>R8</span>
              <span className="u-c-text">→ {d.common.verdictShort.strong}</span>
            </div>
          </motion.article>
        </div>
      </div>
    </section>
  );
}
