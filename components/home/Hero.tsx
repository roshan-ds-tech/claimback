"use client";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { Ic, P, VerdictBadge } from "@/components/ui/icons";
import { Marker } from "@/components/ui/Marker";
import { RevealLines, Tilt } from "@/components/ui/Reveal";
import { useI18n } from "@/lib/i18n/client";

const ease = [0.22, 1, 0.36, 1] as const;

export function Hero() {
  const { d, lang } = useI18n();
  const h = d.home.hero2;
  const reduce = useReducedMotion();
  // Slide only, no fade: the text is painted with the first HTML, so it counts for LCP straight away.
  const rise = (delay: number) => (reduce ? {} : { initial: { y: 14 }, animate: { y: 0 }, transition: { duration: 0.6, ease, delay } });

  return (
    <section className="hero2" aria-labelledby="hero-h">
      <span className="dots" aria-hidden="true" />
      <div className="wrap hero2-grid">
        <div className="stack-32" lang={lang}>
          <motion.p className="proof-chip" {...rise(0)}><span className="tag2">{h.proofTag}</span>{h.proof}</motion.p>
          <RevealLines
            className="mega"
            lines={[
              <span key="1" id="hero-h">{h.l1}</span>,
              <span key="2">
                {h.l2a}{" "}
                <Marker delay={0.9}>
                  <span className="serif-i">{h.l2b}</span>
                </Marker>
              </span>,
            ]}
          />
          <motion.p className="lead" style={{ color: "var(--text)", opacity: 0.78, maxWidth: "46ch" }} {...rise(0.35)}>{h.sub}</motion.p>
          <motion.div className="row stack-sm-full" style={{ gap: 12 }} {...rise(0.45)}>
            <Link className="btn btn-primary btn-lg" href="/check">
              {h.cta}
              <Ic d={P.arrow} />
            </Link>
            <Link className="btn btn-secondary btn-lg" href="/case/sample-strong">{h.example}</Link>
          </motion.div>
          <motion.ul className="trust2" aria-label={d.home.trustLabel} {...rise(0.55)}>
            {h.trust.map((t) => <li key={t}>{t}</li>)}
          </motion.ul>
        </div>

        <motion.div className="tilt" style={{ position: "relative" }} role="img" aria-label={d.home.heroLabel} {...(reduce ? {} : { initial: { opacity: 0, y: 30, rotate: 2 }, animate: { opacity: 1, y: 0, rotate: 0 }, transition: { duration: 0.9, ease, delay: 0.2 } })}>
          <Tilt>
            <div className="letter2" lang="en">
              <span className="scan-clip" aria-hidden="true"><span className="scan" /></span>
              <div className="meta"><span>Ref SHI/CL/2026/04812</span><span>21 Nov 2026</span></div>
              <div className="row" style={{ gap: 12, flexWrap: "nowrap" }}>
                <span className="org-mark"><Ic d={P.bank} className="ic ic-sm" /></span>
                <div>
                  <p className="label">Suraksha Health Insurance Co. (demo)</p>
                  <p className="label muted" style={{ fontWeight: 500 }}>Claims department</p>
                </div>
              </div>
              <p className="h3" style={{ letterSpacing: "-0.03em" }}>Claim decision: repudiated</p>
              <div className="bars"><span style={{ width: "94%" }} /><span style={{ width: "78%" }} /></div>
              <p style={{ fontSize: 17, lineHeight: 1.7 }}>
                The claim is repudiated under <Marker delay={1.4}>Clause 4.1</Marker> for non-disclosure of pre-existing disease (diabetes mellitus).
              </p>
              <div className="bars"><span style={{ width: "88%" }} /><span style={{ width: "64%" }} /><span style={{ width: "40%" }} /></div>
              <p className="label muted" style={{ fontWeight: 500 }}>Authorised signatory</p>
              <motion.div className="stamp2" {...(reduce ? {} : { initial: { opacity: 0, scale: 1.4, rotate: -14 }, animate: { opacity: 1, scale: 1, rotate: -6 }, transition: { duration: 0.48, ease, delay: 2.1 } })}>
                <VerdictBadge v="strong" label={d.common.verdict.strong} size="lg" style={{ boxShadow: "var(--shadow-2)" }} />
              </motion.div>
            </div>
          </Tilt>
          <motion.div className="result2" {...(reduce ? {} : { initial: { opacity: 0, y: 24 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.6, ease, delay: 2.4 } })}>
            <span className="k">{h.found}</span>
            <p style={{ fontSize: 17, lineHeight: 1.45, fontWeight: 600 }}>{h.foundLine}</p>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}
