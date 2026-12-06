"use client";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Ic, P } from "@/components/ui/Icons";
import { EASE_OUT } from "@/components/ui/motion";
import { useI18n } from "@/lib/i18n/client";
import { LangSwitch } from "./LangSwitch";
import type { NavLink } from "./links";

/** The phone menu button: the icon turns between ☰ and ✕. */
export function MenuButton({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  const { d } = useI18n();
  const reduce = useReducedMotion();
  return (
    <button
      type="button"
      className="icon-btn nav-icon show-sm"
      aria-label={open ? d.nav.closeMenu : d.nav.openMenu}
      aria-expanded={open}
      aria-controls="mobile-sheet"
      onClick={onToggle}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={open ? "x" : "m"}
          className="icon-swap"
          initial={reduce ? false : { rotate: -45, opacity: 0 }}
          animate={{ rotate: 0, opacity: 1 }}
          exit={reduce ? undefined : { rotate: 45, opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <Ic d={open ? P.x : P.menu} />
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

/** The phone menu: section links dropping in one after another, the language switch, and the main action. */
export function MobileSheet({
  open,
  links,
  current,
  onClose,
}: {
  open: boolean;
  links: NavLink[];
  current: string | null;
  onClose: () => void;
}) {
  const { d } = useI18n();
  const reduce = useReducedMotion();
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="nav2-sheet"
          id="mobile-sheet"
          initial={reduce ? false : { opacity: 0, y: -12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduce ? undefined : { opacity: 0, y: -8, scale: 0.98 }}
          transition={{ duration: 0.28, ease: EASE_OUT }}
        >
          <nav aria-label={d.nav.mobile}>
            {links.map((l, i) => (
              <motion.div
                key={l.key}
                initial={reduce ? false : { opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.3, ease: EASE_OUT, delay: 0.05 + i * 0.05 }}
              >
                <Link
                  className="item"
                  href={l.href}
                  aria-current={current === l.key ? "page" : undefined}
                  onClick={onClose}
                >
                  <span>{l.label}</span>
                  <Ic d={P.arrow} />
                </Link>
              </motion.div>
            ))}
          </nav>
          <div className="nav2-sheet-lang">
            <span className="label muted">{d.nav.language}</span>
            <LangSwitch className="m" />
          </div>
          <Link className="btn btn-primary btn-block nav2-sheet-cta" href="/check" onClick={onClose}>
            {d.common.cta}
            <Ic d={P.arrow} />
          </Link>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
