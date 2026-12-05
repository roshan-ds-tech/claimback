"use client";
import { useState } from "react";

export type DayPoint = { day: string; strong: number; worth: number; valid: number; other: number; errors: number };

const SERIES = [
  { key: "strong", label: "Strong" },
  { key: "worth", label: "Worth appealing" },
  { key: "valid", label: "Looks valid" },
  { key: "other", label: "In progress" },
  { key: "errors", label: "Failed" },
] as const;

const fmtDay = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

/** Cases per day, stacked by outcome. Hovering a day shows its numbers in the header. */
export function DailyChart({ data }: { data: DayPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const totals = data.map((d) => d.strong + d.worth + d.valid + d.other + d.errors);
  const max = Math.max(4, ...totals);
  const every = Math.ceil(data.length / 7);
  const i = hover ?? data.length - 1;
  const d = data[i];

  return (
    <div>
      <div className="ad-chart-head">
        <p>
          <b>{totals[i]}</b> cases on {fmtDay(d.day)}
        </p>
        <ul className="ad-legend">
          {SERIES.map((s) => (
            <li key={s.key}>
              <i className={`k-${s.key}`} />
              {s.label} <span>{d[s.key]}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="ad-chart" onMouseLeave={() => setHover(null)}>
        <div className="ad-axis" aria-hidden="true">
          <span>{max}</span>
          <span>{Math.round(max / 2)}</span>
          <span>0</span>
        </div>
        <div className="ad-plot" role="list" aria-label="Cases per day">
          {data.map((p, j) => (
            <div
              key={p.day}
              role="listitem"
              tabIndex={0}
              className={`ad-day ${hover === j ? "on" : ""}`}
              onMouseEnter={() => setHover(j)}
              onFocus={() => setHover(j)}
              aria-label={`${fmtDay(p.day)}: ${totals[j]} cases`}
            >
              <div className="ad-stack" style={{ height: `${(totals[j] / max) * 100}%` }}>
                {SERIES.map((s) => (p[s.key] ? <i key={s.key} className={`k-${s.key}`} style={{ flexGrow: p[s.key] }} /> : null))}
              </div>
              {j % every === 0 && <small>{fmtDay(p.day)}</small>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** One horizontal bar split by share, with a small table underneath. */
export function ShareBar({ parts }: { parts: { key: string; label: string; n: number }[] }) {
  const total = parts.reduce((n, p) => n + p.n, 0);
  return (
    <div>
      <div className="ad-share" aria-hidden="true">
        {total ? parts.map((p) => (p.n ? <i key={p.key} className={`k-${p.key}`} style={{ flexGrow: p.n }} /> : null)) : <i className="k-empty" style={{ flexGrow: 1 }} />}
      </div>
      <table className="ad-mini">
        <tbody>
          {parts.map((p) => (
            <tr key={p.key}>
              <td>
                <i className={`ad-dot k-${p.key}`} />
                {p.label}
              </td>
              <td className="num">{p.n}</td>
              <td className="num muted">{total ? Math.round((p.n / total) * 100) : 0}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Ranked list: label, count, and a thin bar for scale. */
export function RankList({ items, empty = "No data yet" }: { items: { label: string; n: number; sub?: string }[]; empty?: string }) {
  if (!items.length) return <p className="ad-empty">{empty}</p>;
  const max = Math.max(1, ...items.map((i) => i.n));
  return (
    <ul className="ad-rank">
      {items.map((it) => (
        <li key={it.label}>
          <div className="row1">
            <span className="lbl">{it.label}</span>
            {it.sub && <span className="muted sub">{it.sub}</span>}
            <span className="num">{it.n}</span>
          </div>
          <div className="bar">
            <span style={{ width: `${(it.n / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Steps as a plain table: count and share of cases started. */
export function StepsTable({ steps }: { steps: { label: string; n: number }[] }) {
  const top = steps[0]?.n ?? 0;
  return (
    <table className="ad-mini">
      <tbody>
        {steps.map((s) => (
          <tr key={s.label}>
            <td>{s.label}</td>
            <td className="num">{s.n}</td>
            <td className="num muted">{top ? Math.round((s.n / top) * 100) : 0}%</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
