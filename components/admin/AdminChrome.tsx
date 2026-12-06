"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import type { Range } from "@/lib/admin/stats";
import { useThemeToggle } from "@/components/hooks/useThemeToggle";
import { Ic, P } from "../ui/Icons";
import { LogoMark } from "../ui/LogoMark";
import { EASE_OUT } from "../ui/motion";

type Status = "ok" | "degraded" | "unknown";
const STATUS_LABEL: Record<Status, string> = {
  ok: "All systems normal",
  degraded: "Degraded",
  unknown: "Status unknown",
};

const NAV = [
  { id: "overview", label: "Overview", icon: P.rules },
  { id: "activity", label: "Activity", icon: P.cal },
  { id: "outcomes", label: "Outcomes", icon: P.tag },
  { id: "complaints", label: "Complaints", icon: P.send },
  { id: "monitoring", label: "Monitoring", icon: P.clock },
  { id: "cases", label: "Recent cases", icon: P.file },
  { id: "system", label: "System", icon: P.shield },
];

/** Left rail: brand, section links, system status, public site and sign out. */
export function AdminSidebar({ status, onNavigate }: { status: Status; onNavigate: () => void }) {
  const router = useRouter();
  const signOut = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
  };
  return (
    <aside className="adm-side" aria-label="Admin">
      <Link href="/admin" className="adm-brand">
        <LogoMark size={34} />
        <span>
          ClaimBack <em>Admin</em>
        </span>
      </Link>
      <nav className="adm-nav" aria-label="Sections">
        {NAV.map((n) => (
          <a key={n.id} href={`#${n.id}`} onClick={onNavigate}>
            <Ic d={n.icon} />
            {n.label}
          </a>
        ))}
      </nav>
      <div className="adm-side-foot">
        <div className={`adm-status ${status === "ok" ? "ok" : "warn"}`}>
          <i />
          <span>{STATUS_LABEL[status]}</span>
        </div>
        <Link href="/" className="adm-link">
          <Ic d={P.ext} /> View public site
        </Link>
        <button type="button" className="adm-link" onClick={signOut}>
          <Ic d={P.lock} /> Sign out
        </button>
      </div>
    </aside>
  );
}

/** Top bar: menu button (small screens), title, date range, refresh and theme. */
export function AdminTopBar({
  menu,
  onMenu,
  range,
  onRange,
  pending,
  onRefresh,
}: {
  menu: boolean;
  onMenu: () => void;
  range: Range;
  onRange: (r: Range) => void;
  pending: boolean;
  onRefresh: () => void;
}) {
  const theme = useThemeToggle();
  return (
    <header className="adm-top">
      <button
        type="button"
        className="adm-icon adm-burger"
        aria-label={menu ? "Close menu" : "Open menu"}
        aria-expanded={menu}
        onClick={onMenu}
      >
        <Ic d={menu ? P.x : P.menu} />
      </button>
      <div className="adm-title">
        <p>Dashboard</p>
        <h1>Overview</h1>
      </div>
      <div className="adm-actions">
        <div className="adm-seg" role="group" aria-label="Date range">
          {([7, 30, 90] as Range[]).map((r) => (
            <button key={r} type="button" aria-pressed={range === r} onClick={() => onRange(r)}>
              {range === r && (
                <motion.span layoutId="adm-range" className="pill" transition={{ duration: 0.3, ease: EASE_OUT }} />
              )}
              <span>{r}d</span>
            </button>
          ))}
        </div>
        <button type="button" className={`adm-icon ${pending ? "spin" : ""}`} aria-label="Refresh" onClick={onRefresh}>
          <Ic d={P.retry} />
        </button>
        <button
          type="button"
          className="adm-icon"
          aria-label={theme.dark ? "Switch to light mode" : "Switch to dark mode"}
          onClick={theme.toggle}
        >
          <Ic d={theme.dark ? P.sun : P.moon} />
        </button>
      </div>
    </header>
  );
}
