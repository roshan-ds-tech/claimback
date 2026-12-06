"use client";
import { useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";

/**
 * The ClaimBack highlighter: a yellow stroke sweeps behind the words once they scroll into view.
 * Drawn as a pseudo-element behind the text, so the words keep full contrast in both themes.
 * Reduced motion: already drawn.
 */
export function Marker({
  children,
  delay = 0.2,
  className = "",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const reduce = useReducedMotion();
  return (
    <span
      ref={ref}
      className={`marker ${inView || reduce ? "on" : ""} ${className}`}
      style={{ ["--mk-delay" as string]: `${reduce ? 0 : delay}s` }}
    >
      {children}
    </span>
  );
}
