"use client";
import {
  compactInr,
  ERROR_LABEL,
  FUNNEL_LABEL,
  LANG_LABEL,
  LEVEL_LABEL,
  pct,
  REASON_LABEL,
  VERDICT_LABEL,
} from "@/lib/admin/display";
import type { DashboardStats } from "@/lib/admin/stats";
import { Card } from "../Card";
import { BarList, Donut, Funnel, StackedBars } from "../Charts";

/** Activity over time, verdicts, reasons, the user journey, insurers, complaints, languages, failures, rate limits. */
export function BreakdownCards({ stats }: { stats: DashboardStats }) {
  const v = stats.verdicts;
  return (
    <>
      <div className="adm-grid-2">
        <Card id="activity" title="Daily activity" sub="New cases per day, by outcome" className="span-2" i={2}>
          <StackedBars data={stats.series} />
        </Card>
        <Card title="Verdicts" sub={`Analysed cases · ${pct(stats.kpis.strongShare.value)} strong`} i={3}>
          <Donut
            parts={(["strong", "worth", "valid"] as const).map((key) => ({
              key,
              label: VERDICT_LABEL[key],
              n: v[key],
            }))}
            center={String(v.strong + v.worth + v.valid)}
            sub="analysed"
          />
        </Card>
      </div>

      <div id="outcomes" className="adm-grid-3">
        <Card title="Rejection reasons" sub="What insurers cite most" i={4}>
          <BarList items={stats.reasons.map((r) => ({ label: REASON_LABEL[r.key] ?? r.key, n: r.n }))} />
        </Card>
        <Card title="Journey" sub="From a new case to an escalation" i={5}>
          <Funnel steps={stats.funnel.map((f) => ({ label: FUNNEL_LABEL[f.key], n: f.n }))} />
        </Card>
        <Card title="Insurers" sub="Analysed cases · amount disputed" i={6}>
          <BarList
            items={stats.insurers.map((x) => ({ label: x.name, n: x.n, sub: compactInr(x.disputed) }))}
            empty="No insurer names read yet"
          />
        </Card>
      </div>

      <div id="complaints" className="adm-grid-4">
        <Card title="Complaints by office" sub="Sent from ClaimBack" i={7}>
          <BarList
            items={stats.complaints.byLevel.map((c) => ({ label: LEVEL_LABEL[c.key] ?? c.key, n: c.n }))}
            empty="No complaints filed yet"
          />
        </Card>
        <Card title="Languages" sub="Chosen by users" i={8}>
          <BarList items={stats.languages.map((l) => ({ label: LANG_LABEL[l.key] ?? l.key, n: l.n }))} />
        </Card>
        <Card title="Failures" sub="Why analyses stopped" i={9}>
          <BarList
            items={stats.errors.map((e) => ({ label: ERROR_LABEL[e.key] ?? e.key, n: e.n }))}
            empty="No failures in this period"
          />
        </Card>
        <Card title="Rate limits" sub="Requests this hour" i={10}>
          <BarList
            items={stats.rateLimits.map((b) => ({ label: b.key, n: b.n }))}
            empty="No limited actions this hour"
          />
        </Card>
      </div>
    </>
  );
}
