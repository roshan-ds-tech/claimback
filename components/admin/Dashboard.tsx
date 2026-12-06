"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ago } from "@/lib/admin/display";
import type { DashboardStats, Range } from "@/lib/admin/stats";
import { Ic, P } from "../ui/Icons";
import { AdminSidebar, AdminTopBar } from "./AdminChrome";
import { BreakdownCards } from "./sections/BreakdownCards";
import { KpiCards } from "./sections/KpiCards";
import { MonitoringCards } from "./sections/MonitoringCards";
import { RecentCases } from "./sections/RecentCases";
import { SystemCard, type Health } from "./sections/SystemCard";

/** The dashboard refreshes itself this often while the tab is visible. */
const REFRESH_MS = 60_000;

/** The admin dashboard: usage and outcomes for the chosen period, monitoring and live system health. */
export function Dashboard({
  stats,
  health,
  error,
}: {
  stats: DashboardStats | null;
  health: Health;
  error: string | null;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [menu, setMenu] = useState(false);
  const range = stats?.range ?? 30;
  const status = !health ? "unknown" : health.status === "ready" ? "ok" : "degraded";

  // Gentle auto-refresh every 60 s while the tab is visible.
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), REFRESH_MS);
    return () => clearInterval(t);
  }, [router]);

  return (
    <div className={`adm ${menu ? "menu-open" : ""}`}>
      <AdminSidebar status={status} onNavigate={() => setMenu(false)} />

      <div className="adm-main">
        <AdminTopBar
          menu={menu}
          onMenu={() => setMenu(!menu)}
          range={range}
          onRange={(r: Range) => start(() => router.push(`/admin?range=${r}`, { scroll: false }))}
          pending={pending}
          onRefresh={() => start(() => router.refresh())}
        />

        <div className="adm-body" aria-busy={pending}>
          {error && (
            <div className="adm-alert" role="alert">
              <Ic d={P.alert} />
              <span>Couldn’t load statistics: {error}</span>
            </div>
          )}

          {stats && (
            <>
              <p className="adm-meta">
                Last {range} days compared with the {range} days before · {stats.totals.allTime.toLocaleString("en-IN")}{" "}
                cases all time · updated {ago(stats.generatedAt)}
              </p>
              <KpiCards stats={stats} />
              <BreakdownCards stats={stats} />
              <MonitoringCards monitoring={stats.monitoring} />
              <RecentCases recent={stats.recent} />
            </>
          )}

          <SystemCard health={health} samples={stats?.totals.samples} />
        </div>
      </div>
      {menu && <button type="button" className="adm-scrim" aria-label="Close menu" onClick={() => setMenu(false)} />}
    </div>
  );
}
