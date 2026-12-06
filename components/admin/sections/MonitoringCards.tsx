"use client";
import { fmt } from "@/lib/i18n/dict";
import { relativeTime } from "@/lib/i18n/admin";

import { useI18n } from "@/lib/i18n/client";
import { fmtVital, pct, VITAL_LIMITS, vitalState } from "@/lib/admin/display";
import type { DashboardStats } from "@/lib/admin/stats";
import { Card } from "../Card";

/** Real-user Core Web Vitals and recent browser errors (masked, no personal data). */
export function MonitoringCards({ monitoring }: { monitoring: DashboardStats["monitoring"] }) {
  const { d } = useI18n();
  const t = d.pageCopy;

  return (
    <div id="monitoring" className="adm-grid-2">
      <Card title={t.realUserPerformance} sub={t.coreWebVitalsAtThe75thPercentile} i={10}>
        <ul className="adm-vitals">
          {monitoring.vitals.map((v) => (
            <li key={v.name} className={`st-${vitalState(v.name, v.p75, v.samples)}`}>
              <span className="adm-vname">{v.name}</span>
              <b>{v.samples ? fmtVital(v.name, v.p75) : "–"}</b>
              <span className="adm-vmeta">
                {v.samples ? fmt(t.adminVisits, { share: pct(v.good), visits: v.samples }) : t.noDataYet}
                {v.p75Mobile != null && ` · ${fmt(t.adminMobile, { value: fmtVital(v.name, v.p75Mobile) })}`}
              </span>
              <span className="adm-vlimit">
                {t.good} {fmtVital(v.name, VITAL_LIMITS[v.name][0])}
              </span>
            </li>
          ))}
        </ul>
      </Card>
      <Card title={t.browserErrors} sub={fmt(t.adminErrors, { n: monitoring.errorCount })} i={11}>
        {monitoring.recentErrors.length ? (
          <ul className="adm-errs">
            {monitoring.recentErrors.map((e, i) => (
              <li key={i}>
                <code>{e.message}</code>
                <span className="muted">
                  {e.page} · {relativeTime(e.at, d)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="adm-empty">{t.noBrowserErrorsReported}</p>
        )}
      </Card>
    </div>
  );
}
