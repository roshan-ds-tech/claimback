"use client";
import { motion, useReducedMotion } from "motion/react";
import { EASE_OUT } from "@/components/ui/motion";
import { WORDMARK } from "@/components/ui/Wordmark";

/** Wordmark whose marker swipe sweeps across "back" once on load. */
export function AnimatedLogo() {
  const reduce = useReducedMotion();
  const h = 34;
  const w = Math.round((WORDMARK.width / WORDMARK.height) * h);
  return (
    <svg className="cb-wordmark" width={w} height={h} viewBox={WORDMARK.viewBox} aria-hidden="true" focusable="false">
      <path d={WORDMARK.claim} transform={WORDMARK.claimTransform} className="u-fill-text" />
      <g transform={WORDMARK.swipeGroupTransform}>
        <motion.path
          d={WORDMARK.swipe}
          style={{ fill: "var(--accent)", transformBox: "fill-box", transformOrigin: "0% 50%" }}
          initial={reduce ? false : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.6, ease: EASE_OUT, delay: 0.3 }}
        />
        <path d={WORDMARK.back} transform={WORDMARK.backTransform} className="u-fill-accent-ink" />
      </g>
    </svg>
  );
}
