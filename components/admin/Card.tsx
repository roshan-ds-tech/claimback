"use client";

import { useI18n } from "@/lib/i18n/client";
import { motion, useReducedMotion } from "motion/react";
import { deltaText } from "@/lib/admin/display";
import { EASE_OUT } from "@/components/ui/motion";

/** Period-over-period change, green when it's good news (or red, with `invert` for "lower is better"). */
export function Delta({ v, pts, invert }: { v: number | null; pts?: boolean; invert?: boolean }) {
  const { d: dictionary } = useI18n();
  const d = deltaText(v, pts, invert);
  if (v === null) d.text = dictionary.pageCopy.deltaNew;
  else if (d.tone === "flat") d.text = dictionary.pageCopy.deltaSame;
  if (d.tone === "flat") return <span className="adm-delta flat">{d.text}</span>;
  return (
    <span className={`adm-delta ${d.tone}`}>
      <svg viewBox="0 0 12 12" aria-hidden="true">
        <path d={d.up ? "M6 2l4 5H2z" : "M6 10L2 5h8z"} />
      </svg>
      {d.text}
    </span>
  );
}

/** A dashboard card that fades in, staggered by `i` (no motion when the user prefers reduced motion). */
export function Card({
  id,
  title,
  sub,
  action,
  children,
  className = "",
  i = 0,
}: {
  id?: string;
  title: string;
  sub?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  i?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      id={id}
      className={`adm-card ${className}`}
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE_OUT, delay: reduce ? 0 : 0.05 * i }}
      aria-labelledby={id ? `${id}-h` : undefined}
    >
      <header className="adm-card-h">
        <div>
          <h2 id={id ? `${id}-h` : undefined}>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {action}
      </header>
      {children}
    </motion.section>
  );
}
