"use client";
import { motion } from "motion/react";
import { EASE_OUT } from "@/components/ui/motion";

/** Magic UI "Blur Fade", toned down: cards rise 8 px over 320 ms, once. Reduced motion: visible from the start. */
export function BlurFade({
  children,
  delay = 0,
  className,
  style,
  as = "div",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  style?: React.CSSProperties;
  as?: "div" | "section" | "li";
}) {
  const C = motion[as];
  return (
    <C
      className={className}
      style={style}
      initial={{ opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ duration: 0.32, ease: EASE_OUT, delay: Math.min(delay, 0.16) }}
    >
      {children}
    </C>
  );
}
