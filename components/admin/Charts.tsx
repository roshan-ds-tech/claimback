"use client";

import { useI18n } from "@/lib/i18n/client";
import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { EASE_OUT } from "@/components/ui/motion";

/** Tiny trend line for KPI cards. */
export function Sparkline({ data, className = "" }: { data: number[]; className?: string }) {
  const w = 120;
  const h = 32;
  const max = Math.max(1, ...data);
  const step = data.length > 1 ? w / (data.length - 1) : w;
  const pts = data.map((v, i) => `${(i * step).toFixed(1)},${(h - 2 - (v / max) * (h - 4)).toFixed(1)}`);
  const area = `0,${h} ${pts.join(" ")} ${w},${h}`;
  return (
    <svg className={`adm-spark ${className}`} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
      <polygon points={area} className="area" />
      <polyline points={pts.join(" ")} className="line" />
    </svg>
  );
}

export type DayPoint = { day: string; strong: number; worth: number; valid: number; other: number; errors: number };
const fmtDay = (d: string, lang: string, long = false) =>
  new Date(d + "T00:00:00Z").toLocaleDateString(`${lang}-IN`, {
    day: "numeric",
    month: "short",
    ...(long ? { weekday: "short" } : {}),
    timeZone: "UTC",
  });

/** Cases per day, stacked by outcome. Hover or focus a day for its numbers. */
export function StackedBars({ data }: { data: DayPoint[] }) {
  const { d, lang } = useI18n();
  const t = d.pageCopy;
  const SEGMENTS = [
    { key: "strong", label: d.common.verdictShort.strong },
    { key: "worth", label: d.common.verdictShort.worth },
    { key: "valid", label: d.common.verdictShort.valid },
    { key: "other", label: t.adminRunning },
    { key: "errors", label: t.adminFailed },
  ] as const;
  const reduce = useReducedMotion();
  const [hover, setHover] = useState<number | null>(null);
  const totals = data.map((d) => d.strong + d.worth + d.valid + d.other + d.errors);
  const max = Math.max(4, ...totals);
  const ticks = [max, Math.round(max / 2), 0];
  const labelEvery = Math.ceil(data.length / 8);
  const h = hover ?? data.length - 1;
  const cur = data[h];
  if (!cur) return <p className="adm-empty">{t.noCasesYet}</p>;

  return (
    <div className="adm-bars-wrap">
      <div className="adm-bars-head">
        <div>
          <p className="adm-k">{fmtDay(cur.day, lang, true)}</p>
          <p className="adm-v">
            {totals[h]} <span>{t.cases}</span>
          </p>
        </div>
        <ul className="adm-legend">
          {SEGMENTS.map((s) => (
            <li key={s.key}>
              <i className={`sw sw-${s.key}`} />
              {s.label}
              <b>{cur[s.key]}</b>
            </li>
          ))}
        </ul>
      </div>
      <div className="adm-bars" onMouseLeave={() => setHover(null)}>
        <div className="adm-grid" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t}>
              <em>{t}</em>
            </span>
          ))}
        </div>
        <div className="adm-cols" role="list" aria-label={t.casesPerDay}>
          {data.map((d, i) => (
            <button
              type="button"
              role="listitem"
              key={d.day}
              className={`adm-col ${hover === i ? "on" : ""}`}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              aria-label={`${fmtDay(d.day, lang, true)}: ${totals[i]} cases`}
            >
              <motion.span
                className="stack"
                style={{ height: `calc((100% - 22px) * ${totals[i] / max})`, transformOrigin: "bottom" }}
                initial={reduce ? false : { scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 0.6, ease: EASE_OUT, delay: reduce ? 0 : i * (0.5 / data.length) }}
              >
                {SEGMENTS.map((s) =>
                  d[s.key] ? <i key={s.key} className={`seg-${s.key}`} style={{ flexGrow: d[s.key] }} /> : null,
                )}
              </motion.span>
              {i % labelEvery === 0 && <small>{fmtDay(d.day, lang)}</small>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Share of analysed cases by verdict. */
export function Donut({
  parts,
  center,
  sub,
}: {
  parts: { key: string; label: string; n: number }[];
  center: string;
  sub: string;
}) {
  const reduce = useReducedMotion();
  const total = parts.reduce((n, p) => n + p.n, 0);
  const r = 52;
  const c = 2 * Math.PI * r;
  const starts = parts.map((_, i) => parts.slice(0, i).reduce((n, p) => n + (total ? (p.n / total) * c : 0), 0));
  return (
    <div className="adm-donut">
      <div className="dring">
        <svg viewBox="0 0 128 128" aria-hidden="true">
          <circle cx="64" cy="64" r={r} className="track" />
          {total > 0 &&
            parts.map((p, i) => {
              const len = (p.n / total) * c;
              return (
                <motion.circle
                  key={p.key}
                  cx="64"
                  cy="64"
                  r={r}
                  className={`arc seg-${p.key}`}
                  strokeDasharray={`${Math.max(0, len - 2)} ${c}`}
                  strokeDashoffset={-starts[i]}
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.6, ease: EASE_OUT }}
                />
              );
            })}
        </svg>
        <div className="mid">
          <b>{center}</b>
          <span>{sub}</span>
        </div>
      </div>
      <ul className="adm-rows">
        {parts.map((p) => (
          <li key={p.key}>
            <i className={`sw sw-${p.key}`} />
            <span>{p.label}</span>
            <b>{p.n}</b>
            <em>{total ? Math.round((p.n / total) * 100) : 0}%</em>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Ranked horizontal bars. */
export function BarList({
  items,
  empty,
  format = (n: number) => String(n),
}: {
  items: { label: string; n: number; sub?: string }[];
  empty?: string;
  format?: (n: number) => string;
}) {
  const reduce = useReducedMotion();
  const max = Math.max(1, ...items.map((i) => i.n));
  const { d } = useI18n();
  if (!items.length) return <p className="adm-empty">{empty ?? d.pageCopy.noDataYet}</p>;
  return (
    <ul className="adm-barlist">
      {items.map((it, i) => (
        <li key={it.label}>
          <motion.span
            className="fill"
            style={{ width: `${(it.n / max) * 100}%`, transformOrigin: "left" }}
            initial={reduce ? false : { scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.55, ease: EASE_OUT, delay: reduce ? 0 : i * 0.05 }}
          />
          <span className="lbl">
            {it.label}
            {it.sub && <small>{it.sub}</small>}
          </span>
          <b>{format(it.n)}</b>
        </li>
      ))}
    </ul>
  );
}

/** Steps from a new case to an escalated complaint, with step-to-step conversion. */
export function Funnel({ steps }: { steps: { label: string; n: number }[] }) {
  const reduce = useReducedMotion();
  const top = Math.max(1, steps[0]?.n ?? 1);
  return (
    <ol className="adm-funnel">
      {steps.map((s, i) => {
        const prev = i ? steps[i - 1].n : s.n;
        return (
          <li key={s.label}>
            <div className="t">
              <span>{s.label}</span>
              <b>{s.n}</b>
              {i > 0 && <em>{prev ? Math.round((s.n / prev) * 100) : 0}%</em>}
            </div>
            <div className="track">
              <motion.span
                style={{ width: `${(s.n / top) * 100}%`, transformOrigin: "left" }}
                initial={reduce ? false : { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.6, ease: EASE_OUT, delay: reduce ? 0 : i * 0.07 }}
              />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
