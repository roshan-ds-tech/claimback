"use client";

import { useI18n } from "@/lib/i18n/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import type { Range } from "@/lib/admin/stats";
import { useThemeToggle } from "@/components/hooks/useThemeToggle";
import { Ic, P } from "../ui/Icons";
import { LogoMark } from "../ui/LogoMark";
import { EASE_OUT } from "../ui/motion";

type Status = "ok" | "degraded" | "unknown";
/** Left rail: brand, section links, system status, public site and sign out. */
export function AdminSidebar({ status, onNavigate }: { status: Status; onNavigate: () => void }) {
  const { d } = useI18n();
  const t = d.pageCopy;
  const STATUS_LABEL: Record<Status, string> = {
    ok: t.adminAllSystemsNormal,
    degraded: t.adminDegraded,
    unknown: t.adminStatusUnknown,
  };

  const NAV = [
    { id: "overview", label: t.adminOverview, icon: P.rules },
    { id: "activity", label: t.adminActivity, icon: P.cal },
    { id: "outcomes", label: t.adminOutcomes, icon: P.tag },
    { id: "complaints", label: t.adminComplaints, icon: P.send },
    { id: "monitoring", label: t.adminMonitoring, icon: P.clock },
    { id: "cases", label: t.adminRecentCases, icon: P.file },
    { id: "system", label: t.adminSystem, icon: P.shield },
  ];

  const router = useRouter();
  const signOut = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
  };
  return (
    <aside className="adm-side" aria-label={t.admin}>
      <Link href="/admin" className="adm-brand">
        <LogoMark size={34} />
        <span>
          {t.claimback} <em>{t.admin}</em>
        </span>
      </Link>
      <nav className="adm-nav" aria-label={t.sections}>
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
          <Ic d={P.ext} /> {t.viewPublicSite}{" "}
        </Link>
        <button type="button" className="adm-link" onClick={signOut}>
          <Ic d={P.lock} /> {t.signOut}{" "}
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
  const { d } = useI18n();
  const t = d.pageCopy;

  const theme = useThemeToggle();
  return (
    <header className="adm-top">
      <button
        type="button"
        className="adm-icon adm-burger"
        aria-label={menu ? t.adminCloseMenu : t.adminOpenMenu}
        aria-expanded={menu}
        onClick={onMenu}
      >
        <Ic d={menu ? P.x : P.menu} />
      </button>
      <div className="adm-title">
        <p>{t.dashboard}</p>
        <h1>{t.overview}</h1>
      </div>
      <div className="adm-actions">
        <div className="adm-seg" role="group" aria-label={t.dateRange}>
          {([7, 30, 90] as Range[]).map((r) => (
            <button key={r} type="button" aria-pressed={range === r} onClick={() => onRange(r)}>
              {range === r && (
                <motion.span layoutId="adm-range" className="pill" transition={{ duration: 0.3, ease: EASE_OUT }} />
              )}
              <span>
                {r}
                {t.d}
              </span>
            </button>
          ))}
        </div>
        <button
          type="button"
          className={`adm-icon ${pending ? "spin" : ""}`}
          aria-label={t.refresh}
          onClick={onRefresh}
        >
          <Ic d={P.retry} />
        </button>
        <button
          type="button"
          className="adm-icon"
          aria-label={theme.dark ? t.adminSwitchToLightMode : t.adminSwitchToDarkMode}
          onClick={theme.toggle}
        >
          <Ic d={theme.dark ? P.sun : P.moon} />
        </button>
      </div>
    </header>
  );
}
