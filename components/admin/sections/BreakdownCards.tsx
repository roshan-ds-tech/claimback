"use client";
import { fmt } from "@/lib/i18n/dict";
import { label } from "@/lib/i18n/admin";

import { useI18n } from "@/lib/i18n/client";
import { compactInr, pct } from "@/lib/admin/display";
import type { DashboardStats } from "@/lib/admin/stats";
import { Card } from "../Card";
import { BarList, Donut, Funnel, StackedBars } from "../Charts";

/** Activity over time, verdicts, reasons, the user journey, insurers, complaints, languages, failures, rate limits. */
export function BreakdownCards({ stats }: { stats: DashboardStats }) {
  const { d } = useI18n();
  const t = d.pageCopy;

  const v = stats.verdicts;
  return (
    <>
      <div className="adm-grid-2">
        <Card id="activity" title={t.dailyActivity} sub={t.newCasesPerDayByOutcome} className="span-2" i={2}>
          <StackedBars data={stats.series} />
        </Card>
        <Card title={t.verdicts} sub={fmt(t.adminStrongShare, { share: pct(stats.kpis.strongShare.value) })} i={3}>
          <Donut
            parts={(["strong", "worth", "valid"] as const).map((key) => ({
              key,
              label: d.common.verdictShort[key],
              n: v[key],
            }))}
            center={String(v.strong + v.worth + v.valid)}
            sub={t.analysed}
          />
        </Card>
      </div>

      <div id="outcomes" className="adm-grid-3">
        <Card title={t.rejectionReasons} sub={t.whatInsurersCiteMost} i={4}>
          <BarList items={stats.reasons.map((r) => ({ label: label(d.adminLabels.REASON_LABEL, r.key), n: r.n }))} />
        </Card>
        <Card title={t.journey} sub={t.fromANewCaseToAnEscalation} i={5}>
          <Funnel steps={stats.funnel.map((f) => ({ label: label(d.adminLabels.FUNNEL_LABEL, f.key), n: f.n }))} />
        </Card>
        <Card title={t.insurers} sub={t.analysedCasesAmountDisputed} i={6}>
          <BarList
            items={stats.insurers.map((x) => ({ label: x.name, n: x.n, sub: compactInr(x.disputed) }))}
            empty={t.noInsurerNamesReadYet}
          />
        </Card>
      </div>

      <div id="complaints" className="adm-grid-4">
        <Card title={t.complaintsByOffice} sub={t.sentFromClaimBack} i={7}>
          <BarList
            items={stats.complaints.byLevel.map((c) => ({
              label: label(d.adminLabels.LEVEL_LABEL, c.key),
              n: c.n,
            }))}
            empty={t.noComplaintsFiledYet}
          />
        </Card>
        <Card title={t.languages} sub={t.chosenByUsers} i={8}>
          <BarList items={stats.languages.map((l) => ({ label: label(d.adminLabels.LANG_LABEL, l.key), n: l.n }))} />
        </Card>
        <Card title={t.failures} sub={t.whyAnalysesStopped} i={9}>
          <BarList
            items={stats.errors.map((e) => ({ label: label(d.adminLabels.ERROR_LABEL, e.key), n: e.n }))}
            empty={t.noFailuresInThisPeriod}
          />
        </Card>
        <Card title={t.rateLimits} sub={t.requestsThisHour} i={10}>
          <BarList items={stats.rateLimits.map((b) => ({ label: b.key, n: b.n }))} empty={t.noLimitedActionsThisHour} />
        </Card>
      </div>
    </>
  );
}
