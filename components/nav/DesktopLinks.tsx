"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { useState } from "react";
import { EASE_OUT } from "@/components/ui/motion";
import { useI18n } from "@/lib/i18n/client";
import type { NavLink } from "./links";

/** Section links: a soft highlight follows the pointer; the current page carries the yellow tubelight. */
export function DesktopLinks({ links, current }: { links: NavLink[]; current: string | null }) {
  const { d } = useI18n();
  const [hover, setHover] = useState<string | null>(null);
  return (
    <nav aria-label={d.nav.main} className="hide-sm nav2-links" onMouseLeave={() => setHover(null)}>
      <ul>
        {links.map((l) => {
          const on = current === l.key;
          return (
            <li key={l.key}>
              <Link
                href={l.href}
                className={on ? "on" : ""}
                aria-current={on ? "page" : undefined}
                onMouseEnter={() => setHover(l.key)}
                onFocus={() => setHover(l.key)}
              >
                {hover === l.key && (
                  <motion.span
                    layoutId="nav-hover"
                    className="nav2-hover"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                <span className="t">{l.label}</span>
                {on && (
                  <motion.span
                    layoutId="nav-light"
                    className="nav2-light"
                    transition={{ duration: 0.32, ease: EASE_OUT }}
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
