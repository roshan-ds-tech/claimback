"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from "motion/react";
import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n/client";
import { LANG_LABEL } from "@/lib/i18n/dict";
import { LANGS } from "@/lib/types";
import { Ic, P } from "./ui/icons";
import { LogoMark } from "./ui/logomark";
import { WORDMARK } from "./ui/wordmark";

const ease = [0.22, 1, 0.36, 1] as const;

/** Wordmark whose marker swipe sweeps across "back" once on load. */
function AnimatedLogo() {
  const reduce = useReducedMotion();
  const h = 34;
  const w = Math.round((WORDMARK.width / WORDMARK.height) * h);
  return (
    <svg className="cb-wordmark" width={w} height={h} viewBox={WORDMARK.viewBox} aria-hidden="true" focusable="false">
      <path d={WORDMARK.claim} transform={WORDMARK.claimTransform} style={{ fill: "var(--text)" }} />
      <g transform={WORDMARK.swipeGroupTransform}>
        <motion.path
          d={WORDMARK.swipe}
          style={{ fill: "var(--accent)", transformBox: "fill-box", transformOrigin: "0% 50%" }}
          initial={reduce ? false : { scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.6, ease, delay: 0.3 }}
        />
        <path d={WORDMARK.back} transform={WORDMARK.backTransform} style={{ fill: "var(--accent-ink)" }} />
      </g>
    </svg>
  );
}

function LangSwitch({ className = "" }: { className?: string }) {
  const { lang, setLang, d } = useI18n();
  return (
    <div className={`seg nav-seg ${className}`} role="group" aria-label={d.nav.language}>
      {LANGS.map((l) => (
        <button key={l} type="button" lang={l} aria-pressed={lang === l} onClick={() => setLang(l)}>
          {lang === l && <motion.span layoutId={`lang-pill-${className}`} className="seg-pill" transition={{ duration: 0.3, ease }} />}
          <span style={{ position: "relative" }}>{LANG_LABEL[l]}</span>
        </button>
      ))}
    </div>
  );
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const { d } = useI18n();
  const [mounted, setMounted] = useState(false);
  const reduce = useReducedMotion();
  // eslint-disable-next-line react-hooks/set-state-in-effect -- theme is only known in the browser; render the icon after mount to avoid a hydration mismatch
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";
  return (
    <button type="button" className="icon-btn nav-icon" aria-label={dark ? d.nav.toLight : d.nav.toDark} onClick={() => setTheme(dark ? "light" : "dark")}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={dark ? "sun" : "moon"}
          style={{ display: "grid" }}
          initial={reduce ? false : { rotate: -90, opacity: 0, scale: 0.6 }}
          animate={{ rotate: 0, opacity: 1, scale: 1 }}
          exit={reduce ? undefined : { rotate: 90, opacity: 0, scale: 0.6 }}
          transition={{ duration: 0.32, ease }}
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
  const [open, setOpen] = useState(false);
  const [floating, setFloating] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const { scrollY } = useScroll();

  // Direction is decided on accumulated travel, not per event: the tail of a trackpad fling and
  // 1px layout settles from in-view animations used to flip "hidden" back and forth when scrolling stopped.
  const travel = useRef({ anchor: 0, dir: 0 });
  useMotionValueEvent(scrollY, "change", (y) => {
    setFloating(y > 24);
    const t = travel.current;
    const prev = scrollY.getPrevious() ?? y;
    const dir = Math.sign(y - prev);
    if (dir !== 0 && dir !== t.dir) {
      t.dir = dir;
      t.anchor = prev;
    }
    if (y < 120) setHidden(false);
    else if (t.dir > 0 && y - t.anchor > 48 && !open) setHidden(true);
    else if (t.dir < 0 && t.anchor - y > 32) setHidden(false);
  });

  const current = path.startsWith("/rights") ? "rights" : path.startsWith("/cases") ? "cases" : path.startsWith("/about") ? "about" : path.startsWith("/test-kit") ? "kit" : null;
  const links = [
    { key: "about", label: d.nav.about, href: "/about" },
    { key: "rights", label: d.nav.rights, href: "/rights" },
    { key: "cases", label: d.nav.cases, href: "/cases" },
    { key: "kit", label: d.nav.testKit, href: "/test-kit" },
  ];

  // eslint-disable-next-line react-hooks/set-state-in-effect -- close the mobile menu when the route changes
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (path.startsWith("/admin")) return null; // the admin area has its own shell

  return (
    <>
      <a className="skip" href="#main">{d.common.skip}</a>
      <motion.header
        className={`nav2 ${floating ? "is-floating" : ""}`}
        animate={{ y: hidden && !reduce ? -110 : 0 }}
        transition={{ duration: 0.35, ease }}
      >
        <div className="nav2-shell">
          <Link className="logo" href="/" aria-label={d.nav.home}>
            <motion.span
              className="logo-mark"
              initial={reduce ? false : { rotate: -18, scale: 0.6, opacity: 0 }}
              animate={{ rotate: 0, scale: 1, opacity: 1 }}
              transition={{ duration: 0.5, ease }}
            >
              <LogoMark id="cb-mark-nav" size={floating ? 36 : 40} />
            </motion.span>
            <AnimatedLogo />
          </Link>

          <nav aria-label={d.nav.main} className="hide-sm nav2-links" onMouseLeave={() => setHover(null)}>
            <ul>
              {links.map((l) => {
                const on = current === l.key;
                return (
                  <li key={l.key}>
                    <Link href={l.href} className={on ? "on" : ""} aria-current={on ? "page" : undefined} onMouseEnter={() => setHover(l.key)} onFocus={() => setHover(l.key)}>
                      {hover === l.key && <motion.span layoutId="nav-hover" className="nav2-hover" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                      <span className="t">{l.label}</span>
                      {on && <motion.span layoutId="nav-light" className="nav2-light" transition={{ duration: 0.32, ease }} />}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="nav2-right">
            <LangSwitch className="hide-sm" />
            <ThemeToggle />
            <Link className="btn btn-primary btn-sm hide-sm nav2-cta" href="/check">
              {d.common.cta}
              <Ic d={P.arrow} />
            </Link>
            <button type="button" className="icon-btn nav-icon show-sm" aria-label={open ? d.nav.closeMenu : d.nav.openMenu} aria-expanded={open} aria-controls="mobile-sheet" onClick={() => setOpen(!open)}>
              <AnimatePresence mode="wait" initial={false}>
                <motion.span key={open ? "x" : "m"} style={{ display: "grid" }} initial={reduce ? false : { rotate: -45, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={reduce ? undefined : { rotate: 45, opacity: 0 }} transition={{ duration: 0.2 }}>
                  <Ic d={open ? P.x : P.menu} />
                </motion.span>
              </AnimatePresence>
            </button>
          </div>
        </div>

        <AnimatePresence>
          {open && (
            <motion.div
              className="nav2-sheet"
              id="mobile-sheet"
              initial={reduce ? false : { opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduce ? undefined : { opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.28, ease }}
            >
              <nav aria-label={d.nav.mobile}>
                {links.map((l, i) => (
                  <motion.div key={l.key} initial={reduce ? false : { opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3, ease, delay: 0.05 + i * 0.05 }}>
                    <Link className="item" href={l.href} aria-current={current === l.key ? "page" : undefined} onClick={() => setOpen(false)}>
                      <span>{l.label}</span>
                      <Ic d={P.arrow} />
                    </Link>
                  </motion.div>
                ))}
              </nav>
              <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 20 }}>
                <span className="label muted">{d.nav.language}</span>
                <LangSwitch className="m" />
              </div>
              <Link className="btn btn-primary btn-block" href="/check" style={{ marginTop: 20 }} onClick={() => setOpen(false)}>
                {d.common.cta}
                <Ic d={P.arrow} />
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>
    </>
  );
}
