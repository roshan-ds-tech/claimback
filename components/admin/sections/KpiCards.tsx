"use client";

import { useI18n } from "@/lib/i18n/client";
import { useMemo } from "react";
import { compactInr, pct, secs } from "@/lib/admin/display";
import type { DashboardStats } from "@/lib/admin/stats";
import { Card, Delta } from "../Card";
import { Sparkline } from "../Charts";

/** The six headline numbers, each compared with the previous period. */
export function KpiCards({ stats }: { stats: DashboardStats }) {
  const { d } = useI18n();
  const t = d.pageCopy;

  const k = stats.kpis;
  const all = useMemo(() => stats.series.map((d) => d.strong + d.worth + d.valid + d.other + d.errors), [stats]);
  const done = useMemo(() => stats.series.map((d) => d.strong + d.worth + d.valid), [stats]);
  return (
    <div id="overview" className="adm-kpis">
      <Card title={t.cases2} i={0} className="kpi">
        <p className="adm-big">{k.cases.value.toLocaleString("en-IN")}</p>
        <Delta v={k.cases.delta} />
        <Sparkline data={all} />
      </Card>
      <Card title={t.analysed2} i={1} className="kpi">
        <p className="adm-big">{k.analysed.value.toLocaleString("en-IN")}</p>
        <Delta v={k.analysed.delta} />
        <Sparkline data={done} />
      </Card>
      <Card title={t.successRate} i={2} className="kpi">
        <p className="adm-big">{pct(k.successRate.value)}</p>
        <Delta v={k.successRate.delta} pts />
        <div className="adm-meter">
          <span style={{ width: pct(k.successRate.value) }} />
        </div>
      </Card>
      <Card title={t.medianAnalysisTime} i={3} className="kpi">
        <p className="adm-big">{secs(k.medianMs.value)}</p>
        <Delta v={k.medianMs.delta} invert />
        <p className="adm-foot">
          {t.p95} {secs(k.medianMs.p95)}
        </p>
      </Card>
      <Card title={t.amountDisputed} i={4} className="kpi">
        <p className="adm-big">{compactInr(k.disputed.value)}</p>
        <Delta v={k.disputed.delta} />
        <p className="adm-foot">{t.inAnalysedCases}</p>
      </Card>
      <Card title={t.complaintsFiled} i={5} className="kpi">
        <p className="adm-big">{stats.complaints.total.toLocaleString("en-IN")}</p>
        <span className="adm-delta flat">
          {stats.complaints.delivered} {t.deliveredByEmail}
        </span>
        <p className="adm-foot">{t.fromTheClaimBackPortal}</p>
      </Card>
    </div>
  );
}
