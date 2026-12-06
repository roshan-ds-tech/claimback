"use client";
import { useState } from "react";
import { ago, REASON_LABEL, secs, VERDICT_LABEL } from "@/lib/admin/display";
import type { DashboardStats } from "@/lib/admin/stats";
import { inr } from "@/lib/format";
import { Card } from "../Card";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "done", label: "Done" },
  { id: "running", label: "Running" },
  { id: "error", label: "Failed" },
] as const;
type Filter = (typeof FILTERS)[number]["id"];

const matches = (status: string, f: Filter) =>
  f === "all" ? true : f === "running" ? !["done", "error"].includes(status) : status === f;

/** The latest cases, filterable by status. No names or policy numbers. */
export function RecentCases({ recent }: { recent: DashboardStats["recent"] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const rows = recent.filter((r) => matches(r.status, filter));

  return (
    <Card
      id="cases"
      title="Recent cases"
      sub="No names or policy numbers are shown here"
      i={10}
      action={
        <div className="adm-chips" role="group" aria-label="Filter by status">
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
              <th scope="col">Case</th>
              <th scope="col">Status</th>
              <th scope="col">Verdict</th>
              <th scope="col">Reason</th>
              <th scope="col">Insurer</th>
              <th scope="col" className="num">
                Disputed
              </th>
              <th scope="col">Lang</th>
              <th scope="col" className="num">
                Time
              </th>
              <th scope="col" className="num">
                Created
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.ref + r.createdAt}>
                <td className="mono">{r.ref}</td>
                <td>
                  <span className={`adm-pill st-${r.status}`}>{r.status}</span>
                </td>
                <td>
                  {r.verdict ? (
                    <span className={`adm-pill v-${r.verdict}`}>{VERDICT_LABEL[r.verdict]}</span>
                  ) : (
                    <span className="muted">—</span>
                  )}
                </td>
                <td>
                  {r.reason ? (REASON_LABEL[r.reason] ?? r.reason) : "—"}
                  {r.confidence != null && <small className="muted"> · {Math.round(r.confidence * 100)}%</small>}
                </td>
                <td className="trunc">{r.insurer ?? "—"}</td>
                <td className="num">{r.disputed ? inr(Number(r.disputed)) : "—"}</td>
                <td className="mono">{r.language}</td>
                <td className="num">{r.ms ? secs(r.ms) : "—"}</td>
                <td className="num muted">{ago(r.createdAt)}</td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={9} className="adm-empty">
                  No cases match this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
