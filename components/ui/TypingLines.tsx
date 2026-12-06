"use client";
import { motion, useReducedMotion } from "motion/react";
import { EASE_OUT } from "@/components/ui/motion";

/**
 * Grey lines that "type" in one after another, standing in for the text of a letter.
 * `inView` waits until they scroll into view; otherwise they start on mount. Reduced motion shows them at once.
 */
export function TypingLines({
  widths,
  delay,
  step,
  duration,
  inView = false,
}: {
  widths: string[];
  delay: number;
  step: number;
  duration: number;
  inView?: boolean;
}) {
  const reduce = useReducedMotion();
  const show = { scaleX: 1 };
  return (
    <div className="typing">
      {widths.map((w, i) => (
        <motion.span
          key={i}
          style={{ width: w }}
          initial={reduce ? false : { scaleX: 0 }}
          {...(inView ? { whileInView: show, viewport: { once: true } } : { animate: show })}
          transition={{ duration, ease: EASE_OUT, delay: delay + i * step }}
        />
      ))}
    </div>
  );
}
