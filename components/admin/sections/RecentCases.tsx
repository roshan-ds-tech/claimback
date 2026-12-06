"use client";
import { label } from "@/lib/i18n/admin";
import { relativeTime } from "@/lib/i18n/admin";

import { useI18n } from "@/lib/i18n/client";
import { useState } from "react";
import { secs } from "@/lib/admin/display";
import type { DashboardStats } from "@/lib/admin/stats";
import { inr } from "@/lib/format";
import { Card } from "../Card";

type Filter = "all" | "done" | "running" | "error";
const matches = (status: string, f: Filter) =>
  f === "all" || (f === "running" ? !["done", "error"].includes(status) : status === f);

/** The latest cases, filterable by status. No names or policy numbers. */
export function RecentCases({ recent }: { recent: DashboardStats["recent"] }) {
  const { d } = useI18n();
  const t = d.pageCopy;
  const FILTERS = [
    { id: "all", label: t.adminAll },
    { id: "done", label: t.adminDone },
    { id: "running", label: t.adminRunning },
    { id: "error", label: t.adminFailed },
  ] as const;

  const [filter, setFilter] = useState<Filter>("all");
  const rows = recent.filter((r) => matches(r.status, filter));

  return (
    <Card
      id="cases"
      title={t.recentCases}
      sub={t.noNamesOrPolicyNumbersAreShown}
      i={10}
      action={
        <div className="adm-chips" role="group" aria-label={t.filterByStatus}>
          {FILTERS.map((f) => (
            <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
              {f.label}
            </button>
          ))}
        </div>
      }
    >
      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th scope="col">{t.case2}</th>
              <th scope="col">{t.status}</th>
              <th scope="col">{t.verdict2}</th>
              <th scope="col">{t.reason}</th>
              <th scope="col">{t.insurer}</th>
              <th scope="col" className="num">
                {t.disputed}{" "}
              </th>
              <th scope="col">{t.lang}</th>
              <th scope="col" className="num">
                {t.time}{" "}
              </th>
              <th scope="col" className="num">
                {t.created}{" "}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.ref + r.createdAt}>
                <td className="mono">{r.ref}</td>
                <td>
                  <span className={`adm-pill st-${r.status}`}>{label(d.adminLabels.status, r.status)}</span>
                </td>
                <td>
                  {r.verdict ? (
                    <span className={`adm-pill v-${r.verdict}`}>{label(d.common.verdictShort, r.verdict)}</span>
                  ) : (
                    <span className="muted">—</span>
                  )}
                </td>
                <td>
                  {r.reason ? (label(d.adminLabels.REASON_LABEL, r.reason) ?? r.reason) : "—"}
                  {r.confidence != null && <small className="muted"> · {Math.round(r.confidence * 100)}%</small>}
                </td>
                <td className="trunc">{r.insurer ?? "—"}</td>
                <td className="num">{r.disputed ? inr(Number(r.disputed)) : "—"}</td>
                <td className="mono">{r.language}</td>
                <td className="num">{r.ms ? secs(r.ms) : "—"}</td>
                <td className="num muted">{relativeTime(r.createdAt, d)}</td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={9} className="adm-empty">
                  {" "}
                  {t.noCasesMatchThisFilter}{" "}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
