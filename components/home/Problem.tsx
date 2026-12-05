"use client";
import { useInView } from "motion/react";
import { useRef } from "react";
import { Marker } from "@/components/ui/Marker";
import { NumberTicker } from "@/components/ui/NumberTicker";
import { ScrollWords } from "@/components/ui/ScrollWords";
import { useI18n } from "@/lib/i18n/client";

const SOURCES = [
  { label: "Business Standard", href: "https://www.business-standard.com/industry/news/health-insurers-disallowed-claims-worth-rs-15-100-cr-during-fy24-irdai-124123000562_1.html" },
  { label: "Moneylife", href: "https://moneylife.in/article/health-insurance-claims-worth-rs2603765-crore-rejected-by-insurers-in-fy2324-govt/76282.html" },
];

/**
 * The problem, as one statement that lights up word by word as you scroll (ending on the highlighted ₹ figure),
 * then three numbers on a black panel: the 71 paise ring (Animated Circular Progress Bar), the ₹15,100 cr cut, and ₹0 to complain.
 */
export function Problem() {
  const { d } = useI18n();
  const t = d.home.statement;
  const p = d.home.problem;
  const ring = useRef<HTMLDivElement>(null);
  const inView = useInView(ring, { once: true, margin: "-80px" });
  const hi = t.text.split(" ").findIndex((w) => w.startsWith(t.hl));
  return (
    <section className="section" aria-labelledby="problem-h" style={{ paddingTop: 72 }}>
      <div className="wrap">
        <p className="eyebrow" id="problem-h" style={{ marginBottom: 28 }}>{t.eyebrow}</p>
        <ScrollWords
          className="statement"
          text={t.text}
          render={(w, i) => (i === hi || i === hi + 1 ? <Marker delay={0.1}>{w}</Marker> : w)}
        />
        <div className="stats-panel">
          <div className="stat">
            <div ref={ring} style={{ position: "relative", width: 132, height: 132 }}>
              <svg className="cb-ring" width="132" height="132" viewBox="0 0 120 120" aria-hidden="true">
                <circle className="track" cx="60" cy="60" r="52" />
                {inView && <circle className="val" cx="60" cy="60" r="52" />}
              </svg>
              <span className="big" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: 40 }}>
                <span>71<span style={{ fontSize: 20 }}>p</span></span>
              </span>
            </div>
            <p className="lbl2">{t.s1}</p>
          </div>
          <div className="stat">
            <p className="big y" style={{ whiteSpace: "nowrap", fontSize: "clamp(44px, 4.6vw, 76px)" }}>
              ₹<NumberTicker value={15100} duration={1200} />
              <span style={{ fontSize: "0.45em", letterSpacing: "-0.02em" }}> cr</span>
            </p>
            <p className="lbl2">{t.s2}</p>
          </div>
          <div className="stat">
            <p className="big">{t.s3big}</p>
            <p className="lbl2">{t.s3}</p>
          </div>
          <p className="footnote src">
            {p.source}{" "}
            {SOURCES.map((s, i) => (
              <span key={s.href}>
                <a href={s.href} target="_blank" rel="noopener noreferrer">{s.label}</a>
                {i < SOURCES.length - 1 ? " · " : "."}
              </span>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
}
