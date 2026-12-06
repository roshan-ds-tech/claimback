"use client";
import { motion } from "motion/react";
import { EASE_OUT } from "@/components/ui/motion";

/** Page transition: opacity only, 320 ms ease-out (reduced motion: handled by MotionConfig). */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.32, ease: EASE_OUT }}>
      {children}
    </motion.div>
  );
}
