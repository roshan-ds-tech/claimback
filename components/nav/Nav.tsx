"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { Ic, P } from "@/components/ui/Icons";
import { LogoMark } from "@/components/ui/LogoMark";
import { useThemeToggle } from "@/components/hooks/useThemeToggle";
import { EASE_OUT } from "@/components/ui/motion";
import { AnimatedLogo } from "./AnimatedLogo";
import { DesktopLinks } from "./DesktopLinks";
import { LangSwitch } from "./LangSwitch";
import { MenuButton, MobileSheet } from "./MobileSheet";
import { currentKey, useNavLinks } from "./links";
import { useHideOnScroll } from "@/components/hooks/useHideOnScroll";

function ThemeToggle() {
  const { d } = useI18n();
  const { dark, toggle } = useThemeToggle();
  const reduce = useReducedMotion();
  return (
    <button
      type="button"
      className="icon-btn nav-icon"
      aria-label={dark ? d.nav.toLight : d.nav.toDark}
      onClick={toggle}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={dark ? "sun" : "moon"}
          className="icon-swap"
          initial={reduce ? false : { rotate: -90, opacity: 0, scale: 0.6 }}
          animate={{ rotate: 0, opacity: 1, scale: 1 }}
          exit={reduce ? undefined : { rotate: 90, opacity: 0, scale: 0.6 }}
          transition={{ duration: 0.32, ease: EASE_OUT }}
        >
          <Ic d={dark ? P.sun : P.moon} />
        </motion.span>
      </AnimatePresence>
    </button>
  );
}

/**
 * Navbar: flat at the top of the page, then it lifts into a floating glass pill.
 * Hides while you scroll down, returns when you scroll up. A soft highlight follows the pointer across links;
 * the current page carries a yellow tubelight. On phones the menu sheet drops in with staggered links.
 */
export function Nav() {
  const { d } = useI18n();
  const path = usePathname();
  const reduce = useReducedMotion();
  const links = useNavLinks();
  const current = currentKey(links, path);
  // The page the mobile menu was opened on: moving to another page closes it, with no effect needed.
  const [openOn, setOpenOn] = useState<string | null>(null);
  if (openOn !== null && openOn !== path) setOpenOn(null); // forget it, so coming back later doesn't reopen it
  const open = openOn === path;
  const setOpen = (v: boolean) => setOpenOn(v ? path : null);
  const { floating, hidden } = useHideOnScroll(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (path.startsWith("/admin")) return null; // the admin area has its own shell

  return (
    <>
      <a className="skip" href="#main">
        {d.common.skip}
      </a>
      <motion.header
        className={`nav2 ${floating ? "is-floating" : ""}`}
        animate={{ y: hidden && !reduce ? -110 : 0 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
      >
        <div className="nav2-shell">
          <Link className="logo" href="/" aria-label={d.nav.home}>
            <motion.span
              className="logo-mark"
              initial={reduce ? false : { rotate: -18, scale: 0.6, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              transition={{ duration: 0.5, ease: EASE_OUT }}
            >
              <LogoMark id="cb-mark-nav" size={floating ? 36 : 40} />
            </motion.span>
            <AnimatedLogo />
          </Link>
          <DesktopLinks links={links} current={current} />
          <div className="nav2-right">
            <LangSwitch className="hide-sm" />
            <ThemeToggle />
            <Link className="btn btn-primary btn-sm hide-sm nav2-cta" href="/check">
              {d.common.cta}
              <Ic d={P.arrow} />
            </Link>
            <MenuButton open={open} onToggle={() => setOpen(!open)} />
          </div>
        </div>
        <MobileSheet open={open} links={links} current={current} onClose={() => setOpen(false)} />
      </motion.header>
    </>
  );
}
