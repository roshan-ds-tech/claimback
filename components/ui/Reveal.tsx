"use client";
import { motion, useInView, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { useRef } from "react";
import { EASE_OUT } from "@/components/ui/motion";

/** Lines rise out of a mask, staggered (headline entrance). Reduced motion: shown at once. */
export function RevealLines({
  lines,
  className = "",
  as = "h1",
  delay = 0.05,
}: {
  lines: React.ReactNode[];
  className?: string;
  as?: "h1" | "h2";
  delay?: number;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLHeadingElement>(null);
  // Observe the heading itself: the masked inner lines are fully clipped, so they never report as visible.
  const inView = useInView(ref, { once: true, margin: "0px 0px -8% 0px" });
  const Tag = as;
  return (
    <Tag className={className} ref={ref}>
      {lines.map((l, i) => (
        <span key={i} className="line-mask">
          <motion.span
            initial={reduce ? false : { y: "105%" }}
            animate={inView || reduce ? { y: "0%" } : { y: "105%" }}
            transition={{ duration: 0.8, ease: EASE_OUT, delay: delay + i * 0.09 }}
          >
            {l}
          </motion.span>
        </span>
      ))}
    </Tag>
  );
}

/** A gentle 3D tilt that follows the pointer (max 5°). Off for touch and reduced motion. */
export function Tilt({
  children,
  className = "",
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const reduce = useReducedMotion();
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const sx = useSpring(rx, { stiffness: 120, damping: 18 });
  const sy = useSpring(ry, { stiffness: 120, damping: 18 });
  if (reduce)
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  return (
    <motion.div
      className={className}
      style={{ ...style, rotateX: sx, rotateY: sy, transformStyle: "preserve-3d" }}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse") return;
        const r = e.currentTarget.getBoundingClientRect();
        ry.set(((e.clientX - r.left) / r.width - 0.5) * 10);
        rx.set(-((e.clientY - r.top) / r.height - 0.5) * 8);
      }}
      onPointerLeave={() => {
        rx.set(0);
        ry.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}
