"use client";
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef } from "react";

function Word({ children, p, i, n }: { children: React.ReactNode; p: MotionValue<number>; i: number; n: number }) {
  // Starts at 0.45, not lower: unlit words stay readable (3:1 for large text) while the effect is still visible.
  const opacity = useTransform(p, [i / n, (i + 1) / n], [0.45, 1]);
  return (
    <motion.span className="w" style={{ opacity }}>
      {children}
    </motion.span>
  );
}

/**
 * Scroll-lit paragraph (the "text reveal" pattern): each word goes from grey to full ink as you scroll.
 * `highlight` words are wrapped by the caller-provided renderer (e.g. the yellow marker).
 * Reduced motion: the text is simply shown.
 */
export function ScrollWords({
  text,
  className = "",
  render,
}: {
  text: string;
  className?: string;
  render?: (word: string, i: number) => React.ReactNode;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.5"] });
  const words = text.split(" ");
  if (reduce)
    return (
      <p ref={ref} className={className}>
        {words.map((w, i) => (
          <span key={i} className="w">
            {render ? render(w, i) : w}
          </span>
        ))}
      </p>
    );
  return (
    <p ref={ref} className={className}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {words.map((w, i) => (
          <Word key={i} p={scrollYProgress} i={i} n={words.length}>
            {render ? render(w, i) : w}
          </Word>
        ))}
      </span>
    </p>
  );
}
