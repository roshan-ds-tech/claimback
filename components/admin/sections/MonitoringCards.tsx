"use client";
import { ago, fmtVital, pct, VITAL_LIMITS, vitalState } from "@/lib/admin/display";
import type { DashboardStats } from "@/lib/admin/stats";
import { Card } from "../Card";

/** Real-user Core Web Vitals and recent browser errors (masked, no personal data). */
export function MonitoringCards({ monitoring }: { monitoring: DashboardStats["monitoring"] }) {
  return (
    <div id="monitoring" className="adm-grid-2">
      <Card title="Real-user performance" sub="Core Web Vitals at the 75th percentile, from visitors' browsers" i={10}>
        <ul className="adm-vitals">
          {monitoring.vitals.map((v) => (
            <li key={v.name} className={`st-${vitalState(v.name, v.p75, v.samples)}`}>
              <span className="adm-vname">{v.name}</span>
              <b>{v.samples ? fmtVital(v.name, v.p75) : "–"}</b>
              <span className="adm-vmeta">
                {v.samples ? `${pct(v.good)} good · ${v.samples} visits` : "no data yet"}
                {v.p75Mobile != null && ` · mobile ${fmtVital(v.name, v.p75Mobile)}`}
              </span>
              <span className="adm-vlimit">good ≤ {fmtVital(v.name, VITAL_LIMITS[v.name][0])}</span>
            </li>
          ))}
        </ul>
      </Card>
      <Card title="Browser errors" sub={`${monitoring.errorCount} in this period · masked, no personal data`} i={11}>
        {monitoring.recentErrors.length ? (
          <ul className="adm-errs">
            {monitoring.recentErrors.map((e, i) => (
              <li key={i}>
                <code>{e.message}</code>
                <span className="muted">
                  {e.page} · {ago(e.at)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="adm-empty">No browser errors reported.</p>
        )}
      </Card>
    </div>
  );
}
