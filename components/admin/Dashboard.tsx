"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import { useEffect, useMemo, useState, useTransition } from "react";
import type { DashboardStats, Range } from "@/lib/admin/stats";
import type { healthReport } from "@/lib/health";
import { inr } from "@/lib/format";
import { Ic, P } from "../ui/icons";
import { LogoMark } from "../ui/logomark";
import { DailyChart, RankList, ShareBar, StepsTable } from "./charts";

type Health = Awaited<ReturnType<typeof healthReport>> | null;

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
const ERROR: Record<string, string> = { unreadable: "Unreadable upload", busy: "AI busy", failed: "Pipeline error" };
const STEP: Record<string, string> = { created: "Cases started", analysed: "Analysed", letters: "Letter written", sent: "Complaint sent to insurer", escalated: "Escalated to IRDAI / Ombudsman" };
const LEVEL: Record<string, string> = { company: "Insurance company", bima_bharosa: "IRDAI", ombudsman: "Ombudsman" };

const pct = (x: number) => `${Math.round(x * 100)}%`;
const secs = (ms: number) => (ms ? `${(ms / 1000).toFixed(1)} s` : "–");
const money = (n: number) => (n >= 1e7 ? `₹${(n / 1e7).toFixed(2)} Cr` : n >= 1e5 ? `₹${(n / 1e5).toFixed(2)} L` : inr(n));
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });

function Change({ v, pts, lowerIsBetter }: { v: number | null; pts?: boolean; lowerIsBetter?: boolean }) {
  if (v === null) return <span className="ad-chg">new</span>;
  if (!Number.isFinite(v) || Math.abs(v) < 0.005) return <span className="ad-chg">no change</span>;
  const up = v > 0;
  const good = lowerIsBetter ? !up : up;
  return <span className={`ad-chg ${good ? "good" : "bad"}`}>{`${up ? "+" : "−"}${Math.abs(Math.round(v * 100))}${pts ? " pts" : "%"}`}</span>;
}

function Panel({ id, title, note, right, children, className = "" }: { id?: string; title: string; note?: string; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={`ad-panel ${className}`} aria-labelledby={id ? `${id}-h` : undefined}>
      <header>
        <div>
          <h2 id={id ? `${id}-h` : undefined}>{title}</h2>
          {note && <p>{note}</p>}
        </div>
        {right}
      </header>
      {children}
    </section>
  );
}

function ThemeButton() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setMounted(true), []);
  const dark = mounted && resolvedTheme === "dark";
  return (
    <button type="button" className="ad-btn icon" aria-label={dark ? "Light mode" : "Dark mode"} title={dark ? "Light mode" : "Dark mode"} onClick={() => setTheme(dark ? "light" : "dark")}>
      <Ic d={dark ? P.sun : P.moon} />
    </button>
  );
}

const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "activity", label: "Activity" },
  { id: "outcomes", label: "Outcomes" },
  { id: "complaints", label: "Complaints" },
  { id: "cases", label: "Cases" },
  { id: "system", label: "System" },
];

export function Dashboard({ stats, health, error }: { stats: DashboardStats | null; health: Health; error: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [filter, setFilter] = useState<"all" | "done" | "error" | "running">("all");
  const range = stats?.range ?? 30;

  const setRange = (r: Range) => start(() => router.push(`/admin?range=${r}`, { scroll: false }));
  const refresh = () => start(() => router.refresh());
  const signOut = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
  };

  useEffect(() => {
    const t = setInterval(() => document.visibilityState === "visible" && router.refresh(), 60_000);
    return () => clearInterval(t);
  }, [router]);

  const rows = useMemo(
    () => (stats?.recent ?? []).filter((r) => (filter === "all" ? true : filter === "running" ? !["done", "error"].includes(r.status) : r.status === filter)),
    [stats, filter],
  );

  const k = stats?.kpis;
  const checks: Record<string, string> = health?.checks ?? {};
  const ok = health?.status === "ready";

  return (
    <div className="ad">
      <header className="ad-top">
        <div className="ad-top-in">
          <Link href="/admin" className="ad-brand">
            <LogoMark size={26} />
            <span>ClaimBack</span>
            <span className="ad-sep">/</span>
            <span className="muted">Admin</span>
          </Link>
          <nav className="ad-tabs" aria-label="Sections">
            {SECTIONS.map((s) => (
              <a key={s.id} href={`#${s.id}`}>
                {s.label}
              </a>
            ))}
          </nav>
          <div className="ad-top-r">
            <span className={`ad-health ${ok ? "ok" : "warn"}`} title={ok ? "All checks pass" : "Some checks are not OK"}>
              <i />
              {health ? (ok ? "Operational" : "Degraded") : "Unknown"}
            </span>
            <ThemeButton />
            <button type="button" className="ad-btn" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="ad-main" aria-busy={pending}>
        <div className="ad-titlebar">
          <div>
            <h1>Overview</h1>
            {stats && (
              <p className="muted">
                Last {range} days, compared with the {range} days before. {stats.totals.allTime.toLocaleString("en-IN")} cases in total.
              </p>
            )}
          </div>
          <div className="ad-controls">
            <div className="ad-seg" role="group" aria-label="Date range">
              {([7, 30, 90] as Range[]).map((r) => (
                <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)}>
                  {r} days
                </button>
              ))}
            </div>
            <button type="button" className="ad-btn" onClick={refresh} disabled={pending}>
              <Ic d={P.retry} />
              {pending ? "Refreshing" : "Refresh"}
            </button>
          </div>
        </div>

        {error && (
          <p className="ad-error" role="alert">
            Couldn’t load statistics: {error}
          </p>
        )}

        {stats && k && (
          <>
            <section id="overview" className="ad-kpis" aria-label="Key numbers">
              <div>
                <p>Cases</p>
                <b>{k.cases.value.toLocaleString("en-IN")}</b>
                <Change v={k.cases.delta} />
              </div>
              <div>
                <p>Analysed</p>
                <b>{k.analysed.value.toLocaleString("en-IN")}</b>
                <Change v={k.analysed.delta} />
              </div>
              <div>
                <p>Success rate</p>
                <b>{pct(k.successRate.value)}</b>
                <Change v={k.successRate.delta} pts />
              </div>
              <div>
                <p>Median analysis</p>
                <b>{secs(k.medianMs.value)}</b>
                <Change v={k.medianMs.delta} lowerIsBetter />
              </div>
              <div>
                <p>Amount disputed</p>
                <b>{money(k.disputed.value)}</b>
                <Change v={k.disputed.delta} />
              </div>
              <div>
                <p>Complaints filed</p>
                <b>{stats.complaints.total.toLocaleString("en-IN")}</b>
                <span className="ad-chg">{stats.complaints.delivered} delivered</span>
              </div>
            </section>

            <div className="ad-row two">
              <Panel id="activity" title="Daily activity" note="New cases per day, by outcome">
                <DailyChart data={stats.series} />
              </Panel>
              <Panel title="Verdicts" note={`${stats.verdicts.strong + stats.verdicts.worth + stats.verdicts.valid} analysed cases`}>
                <ShareBar parts={(["strong", "worth", "valid"] as const).map((v) => ({ key: v, label: VERDICT[v], n: stats.verdicts[v] }))} />
                <p className="ad-foot muted">{stats.needsCheck} flagged for review (classifier and reader disagreed).</p>
              </Panel>
            </div>

            <div id="outcomes" className="ad-row three">
              <Panel title="Rejection reasons">
                <RankList items={stats.reasons.map((r) => ({ label: REASON[r.key] ?? r.key, n: r.n }))} />
              </Panel>
              <Panel title="Insurers" note="Analysed cases and amount disputed">
                <RankList items={stats.insurers.map((x) => ({ label: x.name, n: x.n, sub: money(x.disputed) }))} empty="No insurer names yet" />
              </Panel>
              <Panel title="Progress" note="Share of cases started">
                <StepsTable steps={stats.funnel.map((f) => ({ label: STEP[f.key], n: f.n }))} />
              </Panel>
            </div>

            <div id="complaints" className="ad-row three">
              <Panel title="Complaints filed from ClaimBack" note="Sent directly from the portal">
                <RankList items={stats.complaints.byLevel.map((c) => ({ label: LEVEL[c.key] ?? c.key, n: c.n }))} empty="No complaints filed yet" />
              </Panel>
              <Panel title="Languages">
                <RankList items={stats.languages.map((l) => ({ label: LANG[l.key] ?? l.key, n: l.n }))} />
              </Panel>
              <Panel title="Failures">
                <RankList items={stats.errors.map((e) => ({ label: ERROR[e.key] ?? e.key, n: e.n }))} empty="No failures in this period" />
              </Panel>
            </div>

            <Panel
              id="cases"
              title="Recent cases"
              note="Names, policy numbers and documents are never shown here."
              right={
                <div className="ad-seg small" role="group" aria-label="Filter by status">
                  {(["all", "done", "running", "error"] as const).map((f) => (
                    <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                      {f === "all" ? "All" : f === "done" ? "Done" : f === "running" ? "Running" : "Failed"}
                    </button>
                  ))}
                </div>
              }
            >
              <div className="ad-table-wrap">
                <table className="ad-table">
                  <thead>
                    <tr>
                      <th scope="col">Case</th>
                      <th scope="col">Created</th>
                      <th scope="col">Status</th>
                      <th scope="col">Verdict</th>
                      <th scope="col">Reason</th>
                      <th scope="col">Insurer</th>
                      <th scope="col" className="num">Disputed</th>
                      <th scope="col">Lang</th>
                      <th scope="col" className="num">Time</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.ref + r.createdAt}>
                        <td className="mono">{r.ref}</td>
                        <td className="muted">{when(r.createdAt)}</td>
                        <td>
                          <span className={`ad-status s-${r.status}`}>{r.status}</span>
                        </td>
                        <td>{r.verdict ? VERDICT[r.verdict] : <span className="muted">–</span>}</td>
                        <td>
                          {r.reason ? (REASON[r.reason] ?? r.reason) : "–"}
                          {r.confidence != null && <span className="muted"> ({Math.round(r.confidence * 100)}%)</span>}
                        </td>
                        <td className="trunc">{r.insurer ?? "–"}</td>
                        <td className="num">{r.disputed ? inr(Number(r.disputed)) : "–"}</td>
                        <td>{LANG[r.language] ?? r.language}</td>
                        <td className="num">{r.ms ? secs(r.ms) : "–"}</td>
                      </tr>
                    ))}
                    {!rows.length && (
                      <tr>
                        <td colSpan={9} className="ad-empty">
                          No cases match this filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Panel>
          </>
        )}

        <Panel id="system" title="System" note={health ? `Engine ${health.engine}, served by ${health.instance}` : "Health report unavailable"}>
          <div className="ad-sys">
            <table className="ad-mini">
              <caption>Dependencies</caption>
              <tbody>
                {Object.entries(checks).map(([name, st]) => (
                  <tr key={name}>
                    <td className="cap">{name}</td>
                    <td className={`num st-${st}`}>{st}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <table className="ad-mini">
              <caption>Circuit breakers</caption>
              <tbody>
                {(health?.services ?? [])
                  .filter((s) => s.circuit)
                  .map((s) => (
                    <tr key={s.name}>
                      <td className="cap">{s.name}</td>
                      <td className={`num st-${s.circuit === "closed" ? "ok" : "fail"}`}>{s.circuit}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
            <table className="ad-mini">
              <caption>This instance</caption>
              <tbody>
                <tr>
                  <td>Uptime</td>
                  <td className="num">{health ? `${Math.round(health.uptimeS / 60)} min` : "–"}</td>
                </tr>
                {Object.entries(health?.caches ?? {}).map(([name, c]) => (
                  <tr key={name}>
                    <td>Cache: {name}</td>
                    <td className="num">
                      {c.hits}/{c.hits + c.misses} hits
                    </td>
                  </tr>
                ))}
                <tr>
                  <td>Sample cases</td>
                  <td className="num">{stats?.totals.samples ?? "–"}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Panel>

        <p className="ad-bottom muted">
          <Link href="/">View public site</Link>
        </p>
      </main>
    </div>
  );
}
