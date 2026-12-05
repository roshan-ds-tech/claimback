"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useState, useTransition } from "react";
import type { DashboardStats, Range } from "@/lib/admin/stats";
import type { healthReport } from "@/lib/health";
import { inr } from "@/lib/format";
import { Ic, P } from "../ui/icons";
import { LogoMark } from "../ui/logomark";
import { BarList, Donut, Funnel, Sparkline, StackedBars } from "./charts";

type Health = Awaited<ReturnType<typeof healthReport>> | null;
const ease = [0.22, 1, 0.36, 1] as const;

const REASON: Record<string, string> = {
  non_disclosure: "Non-disclosure",
  ped_waiting: "Pre-existing disease waiting",
  initial_waiting: "Initial waiting period",
  exclusion: "Policy exclusion",
  room_rent_proportionate: "Room rent / proportionate cut",
  non_payable_items: "Non-payable items",
  missing_documents: "Missing documents",
  not_medically_necessary: "Not medically necessary",
  other: "Other / unclear",
};
const LANG: Record<string, string> = { en: "English", kn: "Kannada", hi: "Hindi" };
const VERDICT: Record<string, string> = { strong: "Strong", worth: "Worth appealing", valid: "Looks valid" };
const ERROR: Record<string, string> = { unreadable: "Unreadable upload", busy: "AI busy (circuit open)", failed: "Pipeline failure" };
const FUNNEL: Record<string, string> = { created: "Cases started", analysed: "Analysed", letters: "Letter written", sent: "Complaint sent to insurer", escalated: "Escalated to IRDAI / Ombudsman" };
const LEVEL: Record<string, string> = { company: "Insurance company", bima_bharosa: "IRDAI", ombudsman: "Insurance Ombudsman" };

const pctFmt = (x: number) => `${Math.round(x * 100)}%`;
/** Google's thresholds: good up to the first number, poor above the second. */
const VITAL_LIMITS: Record<string, [number, number]> = { LCP: [2500, 4000], INP: [200, 500], CLS: [0.1, 0.25], FCP: [1800, 3000], TTFB: [800, 1800] };
const fmtVital = (name: string, v: number) => (name === "CLS" ? v.toFixed(2) : v >= 1000 ? `${(v / 1000).toFixed(1)} s` : `${Math.round(v)} ms`);
const secs = (ms: number) => (ms ? `${(ms / 1000).toFixed(1)}s` : "—");
const compactInr = (n: number) => (n >= 1e7 ? `₹${(n / 1e7).toFixed(2)} Cr` : n >= 1e5 ? `₹${(n / 1e5).toFixed(1)} L` : inr(n));
const ago = (iso: string) => {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
};

const NAV = [
  { id: "overview", label: "Overview", icon: P.rules },
  { id: "activity", label: "Activity", icon: P.cal },
  { id: "outcomes", label: "Outcomes", icon: P.tag },
  { id: "complaints", label: "Complaints", icon: P.send },
  { id: "monitoring", label: "Monitoring", icon: P.clock },
  { id: "cases", label: "Recent cases", icon: P.file },
  { id: "system", label: "System", icon: P.shield },
];

function Delta({ v, pts, invert }: { v: number | null; pts?: boolean; invert?: boolean }) {
  if (v === null) return <span className="adm-delta flat">New this period</span>;
  if (!Number.isFinite(v) || Math.abs(v) < 0.005) return <span className="adm-delta flat">No change</span>;
  const up = v > 0;
  const good = invert ? !up : up;
  const txt = pts ? `${up ? "+" : ""}${Math.round(v * 100)} pts` : `${up ? "+" : ""}${Math.round(v * 100)}%`;
  return (
    <span className={`adm-delta ${good ? "good" : "bad"}`}>
      <svg viewBox="0 0 12 12" aria-hidden="true"><path d={up ? "M6 2l4 5H2z" : "M6 10L2 5h8z"} /></svg>
      {txt}
    </span>
  );
}

function Card({ id, title, sub, action, children, className = "", i = 0 }: { id?: string; title: string; sub?: string; action?: React.ReactNode; children: React.ReactNode; className?: string; i?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.section
      id={id}
      className={`adm-card ${className}`}
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease, delay: reduce ? 0 : 0.05 * i }}
      aria-labelledby={id ? `${id}-h` : undefined}
    >
      <header className="adm-card-h">
        <div>
          <h2 id={id ? `${id}-h` : undefined}>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        {action}
      </header>
      {children}
    </motion.section>
  );
}

function ThemeButton() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- theme is only known in the browser; render the icon after mount to avoid a hydration mismatch
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";
  return (
    <button type="button" className="adm-icon" aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} onClick={() => setTheme(dark ? "light" : "dark")}>
      <Ic d={dark ? P.sun : P.moon} />
    </button>
  );
}

export function Dashboard({ stats, health, error }: { stats: DashboardStats | null; health: Health; error: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [filter, setFilter] = useState<"all" | "done" | "error" | "running">("all");
  const [menu, setMenu] = useState(false);
  const range = stats?.range ?? 30;

  const setRange = (r: Range) => start(() => router.push(`/admin?range=${r}`, { scroll: false }));
  const refresh = () => start(() => router.refresh());
  const signOut = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
  };

  // Gentle auto-refresh every 60 s while the tab is visible.
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), 60_000);
    return () => clearInterval(t);
  }, [router]);

  const spark = useMemo(() => (stats?.series ?? []).map((d) => d.strong + d.worth + d.valid + d.other + d.errors), [stats]);
  const doneSpark = useMemo(() => (stats?.series ?? []).map((d) => d.strong + d.worth + d.valid), [stats]);
  const rows = useMemo(
    () =>
      (stats?.recent ?? []).filter((r) =>
        filter === "all" ? true : filter === "running" ? !["done", "error"].includes(r.status) : r.status === filter,
      ),
    [stats, filter],
  );

  const k = stats?.kpis;
  const checks: Record<string, string> = health?.checks ?? {};
  const allOk = health?.status === "ready";

  return (
    <div className={`adm ${menu ? "menu-open" : ""}`}>
      <aside className="adm-side" aria-label="Admin">
        <Link href="/admin" className="adm-brand">
          <LogoMark size={34} />
          <span>
            ClaimBack <em>Admin</em>
          </span>
        </Link>
        <nav className="adm-nav" aria-label="Sections">
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} onClick={() => setMenu(false)}>
              <Ic d={n.icon} />
              {n.label}
            </a>
          ))}
        </nav>
        <div className="adm-side-foot">
          <div className={`adm-status ${allOk ? "ok" : "warn"}`}>
            <i />
            <span>{health ? (allOk ? "All systems normal" : "Degraded") : "Status unknown"}</span>
          </div>
          <Link href="/" className="adm-link">
            <Ic d={P.ext} /> View public site
          </Link>
          <button type="button" className="adm-link" onClick={signOut}>
            <Ic d={P.lock} /> Sign out
          </button>
        </div>
      </aside>

      <div className="adm-main">
        <header className="adm-top">
          <button type="button" className="adm-icon adm-burger" aria-label={menu ? "Close menu" : "Open menu"} aria-expanded={menu} onClick={() => setMenu(!menu)}>
            <Ic d={menu ? P.x : P.menu} />
          </button>
          <div className="adm-title">
            <p>Dashboard</p>
            <h1>Overview</h1>
          </div>
          <div className="adm-actions">
            <div className="adm-seg" role="group" aria-label="Date range">
              {([7, 30, 90] as Range[]).map((r) => (
                <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>
                  {range === r && <motion.span layoutId="adm-range" className="pill" transition={{ duration: 0.3, ease }} />}
                  <span>{r}d</span>
                </button>
              ))}
            </div>
            <button type="button" className={`adm-icon ${pending ? "spin" : ""}`} aria-label="Refresh" onClick={refresh}>
              <Ic d={P.retry} />
            </button>
            <ThemeButton />
          </div>
        </header>

        <div className="adm-body" aria-busy={pending}>
          {error && (
            <div className="adm-alert" role="alert">
              <Ic d={P.alert} />
              <span>Couldn’t load statistics: {error}</span>
            </div>
          )}

          {stats && k && (
            <>
              <p className="adm-meta">
                Last {range} days compared with the {range} days before · {stats.totals.allTime.toLocaleString("en-IN")} cases all time · updated {ago(stats.generatedAt)}
              </p>

              <div id="overview" className="adm-kpis">
                <Card title="Cases" i={0} className="kpi">
                  <p className="adm-big">{k.cases.value.toLocaleString("en-IN")}</p>
                  <Delta v={k.cases.delta} />
                  <Sparkline data={spark} />
                </Card>
                <Card title="Analysed" i={1} className="kpi">
                  <p className="adm-big">{k.analysed.value.toLocaleString("en-IN")}</p>
                  <Delta v={k.analysed.delta} />
                  <Sparkline data={doneSpark} />
                </Card>
                <Card title="Success rate" i={2} className="kpi">
                  <p className="adm-big">{pctFmt(k.successRate.value)}</p>
                  <Delta v={k.successRate.delta} pts />
                  <div className="adm-meter"><span style={{ width: pctFmt(k.successRate.value) }} /></div>
                </Card>
                <Card title="Median analysis time" i={3} className="kpi">
                  <p className="adm-big">{secs(k.medianMs.value)}</p>
                  <Delta v={k.medianMs.delta} invert />
                  <p className="adm-foot">p95 {secs(k.medianMs.p95)}</p>
                </Card>
                <Card title="Amount disputed" i={4} className="kpi">
                  <p className="adm-big">{compactInr(k.disputed.value)}</p>
                  <Delta v={k.disputed.delta} />
                  <p className="adm-foot">in analysed cases</p>
                </Card>
                <Card title="Complaints filed" i={5} className="kpi">
                  <p className="adm-big">{stats.complaints.total.toLocaleString("en-IN")}</p>
                  <span className="adm-delta flat">{stats.complaints.delivered} delivered by email</span>
                  <p className="adm-foot">from the ClaimBack portal</p>
                </Card>
              </div>

              <div className="adm-grid-2">
                <Card id="activity" title="Daily activity" sub="New cases per day, by outcome" className="span-2" i={2}>
                  <StackedBars data={stats.series} />
                </Card>
                <Card title="Verdicts" sub={`Analysed cases · ${pctFmt(k.strongShare.value)} strong`} i={3}>
                  <Donut
                    parts={(["strong", "worth", "valid"] as const).map((v) => ({ key: v, label: VERDICT[v], n: stats.verdicts[v] }))}
                    center={String(stats.verdicts.strong + stats.verdicts.worth + stats.verdicts.valid)}
                    sub="analysed"
                  />
                </Card>
              </div>

              <div id="outcomes" className="adm-grid-3">
                <Card title="Rejection reasons" sub="What insurers cite most" i={4}>
                  <BarList items={stats.reasons.map((r) => ({ label: REASON[r.key] ?? r.key, n: r.n }))} />
                </Card>
                <Card title="Journey" sub="From a new case to an escalation" i={5}>
                  <Funnel steps={stats.funnel.map((f) => ({ label: FUNNEL[f.key], n: f.n }))} />
                </Card>
                <Card title="Insurers" sub="Analysed cases · amount disputed" i={6}>
                  <BarList items={stats.insurers.map((x) => ({ label: x.name, n: x.n, sub: compactInr(x.disputed) }))} empty="No insurer names read yet" />
                </Card>
              </div>

              <div id="complaints" className="adm-grid-4">
                <Card title="Complaints by office" sub="Sent from ClaimBack" i={7}>
                  <BarList items={stats.complaints.byLevel.map((c) => ({ label: LEVEL[c.key] ?? c.key, n: c.n }))} empty="No complaints filed yet" />
                </Card>
                <Card title="Languages" sub="Chosen by users" i={8}>
                  <BarList items={stats.languages.map((l) => ({ label: LANG[l.key] ?? l.key, n: l.n }))} />
                </Card>
                <Card title="Failures" sub="Why analyses stopped" i={9}>
                  <BarList items={stats.errors.map((e) => ({ label: ERROR[e.key] ?? e.key, n: e.n }))} empty="No failures in this period" />
                </Card>
                <Card title="Rate limits" sub="Requests this hour" i={10}>
                  <BarList items={stats.rateLimits.map((b) => ({ label: b.key, n: b.n }))} empty="No limited actions this hour" />
                </Card>
              </div>

              <div id="monitoring" className="adm-grid-2">
                <Card title="Real-user performance" sub="Core Web Vitals at the 75th percentile, from visitors' browsers" i={10}>
                  <ul className="adm-vitals">
                    {stats.monitoring.vitals.map((v) => {
                      const limit = VITAL_LIMITS[v.name];
                      const state = !v.samples ? "none" : v.p75 <= limit[0] ? "good" : v.p75 <= limit[1] ? "ni" : "poor";
                      return (
                        <li key={v.name} className={`st-${state}`}>
                          <span className="adm-vname">{v.name}</span>
                          <b>{v.samples ? fmtVital(v.name, v.p75) : "–"}</b>
                          <span className="adm-vmeta">
                            {v.samples ? `${pctFmt(v.good)} good · ${v.samples} visits` : "no data yet"}
                            {v.p75Mobile != null && ` · mobile ${fmtVital(v.name, v.p75Mobile)}`}
                          </span>
                          <span className="adm-vlimit">good ≤ {fmtVital(v.name, limit[0])}</span>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
                <Card title="Browser errors" sub={`${stats.monitoring.errorCount} in this period · masked, no personal data`} i={11}>
                  {stats.monitoring.recentErrors.length ? (
                    <ul className="adm-errs">
                      {stats.monitoring.recentErrors.map((e, i) => (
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

              <Card
                id="cases"
                title="Recent cases"
                sub="No names or policy numbers are shown here"
                i={10}
                action={
                  <div className="adm-chips" role="group" aria-label="Filter by status">
                    {(["all", "done", "running", "error"] as const).map((f) => (
                      <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                        {f === "all" ? "All" : f === "done" ? "Done" : f === "running" ? "Running" : "Failed"}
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
                        <th scope="col" className="num">Disputed</th>
                        <th scope="col">Lang</th>
                        <th scope="col" className="num">Time</th>
                        <th scope="col" className="num">Created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.ref + r.createdAt}>
                          <td className="mono">{r.ref}</td>
                          <td>
                            <span className={`adm-pill st-${r.status}`}>{r.status}</span>
                          </td>
                          <td>{r.verdict ? <span className={`adm-pill v-${r.verdict}`}>{VERDICT[r.verdict]}</span> : <span className="muted">—</span>}</td>
                          <td>
                            {r.reason ? REASON[r.reason] ?? r.reason : "—"}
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
                          <td colSpan={9} className="adm-empty">No cases match this filter.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            </>
          )}

          <Card id="system" title="System" sub={health ? `Engine ${health.engine} · served by ${health.instance}` : "Health report unavailable"} i={11}>
            <div className="adm-sys">
              <div>
                <p className="adm-k">Dependencies</p>
                <ul className="adm-checks">
                  {Object.entries(checks).map(([name, st]) => (
                    <li key={name}>
                      <i className={`dot ${st}`} />
                      <span>{name}</span>
                      <b>{st}</b>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="adm-k">Services &amp; circuit breakers</p>
                <ul className="adm-checks">
                  {(health?.services ?? []).map((s) => (
                    <li key={s.name}>
                      <i className={`dot ${s.circuit === "open" ? "fail" : s.circuit === "half_open" ? "off" : "ok"}`} />
                      <span>
                        {s.name} <small className="muted">{s.host}</small>
                      </span>
                      <b>{s.circuit ?? "—"}</b>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="adm-k">This instance</p>
                <ul className="adm-checks">
                  <li>
                    <i className="dot ok" />
                    <span>Uptime</span>
                    <b>{health ? `${Math.round(health.uptimeS / 60)} min` : "—"}</b>
                  </li>
                  {Object.entries(health?.caches ?? {}).map(([name, c]) => (
                    <li key={name}>
                      <i className="dot ok" />
                      <span>cache · {name}</span>
                      <b>
                        {c.hits}/{c.hits + c.misses} hits
                      </b>
                    </li>
                  ))}
                  <li>
                    <i className={`dot ${health?.email === "off" ? "off" : "ok"}`} />
                    <span>Complaint email</span>
                    <b>{health?.email ?? "—"}</b>
                  </li>
                  <li>
                    <i className="dot ok" />
                    <span>Sample cases</span>
                    <b>{stats?.totals.samples ?? "—"}</b>
                  </li>
                </ul>
              </div>
            </div>
          </Card>
        </div>
      </div>
      {menu && <button type="button" className="adm-scrim" aria-label="Close menu" onClick={() => setMenu(false)} />}
    </div>
  );
}
