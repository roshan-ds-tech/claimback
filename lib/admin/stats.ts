import "server-only";
import { caseRef } from "../format";
import { supabaseAdmin } from "../supabase/admin";

/** Aggregates for the admin dashboard. Only counts and non-personal fields; no names, policy numbers or letters. */
export const RANGES = [7, 30, 90] as const;
export type Range = (typeof RANGES)[number];

type Row = {
  id: string;
  status: string;
  verdict: "strong" | "worth" | "valid" | null;
  reason_type: string | null;
  reason_confidence: number | null;
  needs_check: boolean;
  language: string;
  insurer: string | null;
  disputed_amount: number | null;
  error: string | null;
  created_at: string;
  analysis_ms: number | null;
};

const DAY = 86_400_000;
const pct = (a: number, b: number) => (b ? a / b : 0);
/** Relative change; null when there was nothing before to compare with. */
const delta = (cur: number, prev: number) => (prev ? (cur - prev) / prev : cur ? null : 0);
function quantile(xs: number[], q: number) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))];
}
const tally = <T extends string>(xs: (T | null)[]) => {
  const m = new Map<string, number>();
  for (const x of xs) if (x) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m].map(([k, n]) => ({ key: k, n })).sort((a, b) => b.n - a.n);
};
/** "Suraksha Health Insurance Co. Ltd" and "SURAKSHA HEALTH INSURANCE CO" count as one insurer. */
const insurerKey = (s: string) =>
  s.replace(/\(.*?\)/g, "").replace(/\b(co|company|ltd|limited|pvt|private|inc)\b\.?/gi, "").replace(/[.,]/g, "").replace(/\s+/g, " ").trim();

function summary(rows: Row[]) {
  const done = rows.filter((r) => r.status === "done");
  const errors = rows.filter((r) => r.status === "error");
  const ms = done.map((r) => r.analysis_ms).filter((x): x is number => typeof x === "number");
  return {
    cases: rows.length,
    analysed: done.length,
    successRate: pct(done.length, done.length + errors.length),
    medianMs: quantile(ms, 0.5),
    p95Ms: quantile(ms, 0.95),
    disputed: done.reduce((n, r) => n + Number(r.disputed_amount ?? 0), 0),
    strongShare: pct(done.filter((r) => r.verdict === "strong").length, done.length),
  };
}

export async function dashboardStats(range: Range, now = Date.now()) {
  const sb = supabaseAdmin();
  const since = new Date(now - range * DAY);
  const before = new Date(now - 2 * range * DAY);
  const hour = new Date(Math.floor(now / 3_600_000) * 3_600_000).toISOString();

  const [casesQ, totalQ, lettersQ, eventsQ, ratesQ, samplesQ, complaintsQ, telemetryQ] = await Promise.all([
    sb
      .from("cases")
      .select("id,status,verdict,reason_type,reason_confidence,needs_check,language,insurer,disputed_amount,error,created_at,analysis_ms")
      .eq("is_sample", false)
      .gte("created_at", before.toISOString())
      .order("created_at", { ascending: false })
      .limit(10_000),
    sb.from("cases").select("id", { count: "exact", head: true }).eq("is_sample", false),
    sb.from("letters").select("case_id,created_at").gte("created_at", since.toISOString()).limit(10_000),
    sb.from("case_events").select("case_id,type,created_at").gte("created_at", since.toISOString()).limit(10_000),
    sb.from("rate_limits").select("bucket,count").eq("window_start", hour),
    sb.from("cases").select("id", { count: "exact", head: true }).eq("is_sample", true),
    sb.from("complaints").select("level,status").gte("created_at", since.toISOString()).limit(10_000),
    sb.from("telemetry").select("kind,name,value,rating,page,message,device,created_at").gte("created_at", since.toISOString()).order("created_at", { ascending: false }).limit(20_000),
  ]);
  const tele = (telemetryQ.error ? [] : (telemetryQ.data ?? [])) as { kind: string; name: string; value: number | null; rating: string | null; page: string; message: string | null; device: string | null; created_at: string }[];
  // Core Web Vitals at the 75th percentile (Google's assessment point), with the share of "good" visits.
  const vitals = ["LCP", "INP", "CLS", "FCP", "TTFB"].map((name) => {
    const v = tele.filter((t) => t.kind === "vital" && t.name === name && typeof t.value === "number");
    const mob = v.filter((t) => t.device === "mobile");
    return {
      name,
      samples: v.length,
      p75: quantile(v.map((t) => t.value!), 0.75),
      p75Mobile: mob.length ? quantile(mob.map((t) => t.value!), 0.75) : null,
      good: v.length ? v.filter((t) => t.rating === "good").length / v.length : 0,
    };
  });
  const clientErrors = tele.filter((t) => t.kind === "error");
  const complaints = complaintsQ.error ? [] : (complaintsQ.data ?? []);
  if (casesQ.error) throw new Error(`cases: ${casesQ.error.message}`);

  const all = (casesQ.data ?? []) as Row[];
  const cur = all.filter((r) => Date.parse(r.created_at) >= since.getTime());
  const prev = all.filter((r) => Date.parse(r.created_at) < since.getTime());
  const s = summary(cur);
  const p = summary(prev);

  // Daily series (local IST days), oldest first.
  const dayKey = (t: number) => new Date(t + 5.5 * 3_600_000).toISOString().slice(0, 10);
  const days: { day: string; strong: number; worth: number; valid: number; other: number; errors: number }[] = [];
  for (let i = range - 1; i >= 0; i--) days.push({ day: dayKey(now - i * DAY), strong: 0, worth: 0, valid: 0, other: 0, errors: 0 });
  const byDay = new Map(days.map((d) => [d.day, d]));
  for (const r of cur) {
    const d = byDay.get(dayKey(Date.parse(r.created_at)));
    if (!d) continue;
    if (r.status === "error") d.errors++;
    else if (r.verdict) d[r.verdict]++;
    else d.other++;
  }

  const done = cur.filter((r) => r.status === "done");
  const inRange = new Set(cur.map((r) => r.id));
  const distinct = (xs: { case_id: string }[]) => new Set(xs.map((x) => x.case_id)).size;
  const letters = lettersQ.data ?? [];
  const events = eventsQ.data ?? [];
  const insurers = new Map<string, { name: string; n: number; disputed: number }>();
  for (const r of done) {
    if (!r.insurer) continue;
    const k = insurerKey(r.insurer).toLowerCase();
    const e = insurers.get(k) ?? { name: insurerKey(r.insurer), n: 0, disputed: 0 };
    e.n++;
    e.disputed += Number(r.disputed_amount ?? 0);
    insurers.set(k, e);
  }

  return {
    range,
    generatedAt: new Date(now).toISOString(),
    totals: { allTime: totalQ.count ?? 0, samples: samplesQ.count ?? 0 },
    kpis: {
      cases: { value: s.cases, delta: delta(s.cases, p.cases) },
      analysed: { value: s.analysed, delta: delta(s.analysed, p.analysed) },
      successRate: { value: s.successRate, delta: p.cases ? s.successRate - p.successRate : null },
      medianMs: { value: s.medianMs, p95: s.p95Ms, delta: delta(s.medianMs, p.medianMs) },
      disputed: { value: s.disputed, delta: delta(s.disputed, p.disputed) },
      strongShare: { value: s.strongShare, delta: p.analysed ? s.strongShare - p.strongShare : null },
    },
    series: days,
    verdicts: { strong: done.filter((r) => r.verdict === "strong").length, worth: done.filter((r) => r.verdict === "worth").length, valid: done.filter((r) => r.verdict === "valid").length },
    reasons: tally(done.map((r) => r.reason_type)),
    languages: tally(cur.map((r) => r.language)),
    errors: tally(cur.filter((r) => r.status === "error").map((r) => r.error ?? "unknown")),
    insurers: [...insurers.values()].sort((a, b) => b.n - a.n).slice(0, 6),
    needsCheck: done.filter((r) => r.needs_check).length,
    monitoring: {
      vitals,
      errorCount: clientErrors.length,
      recentErrors: clientErrors.slice(0, 6).map((e) => ({ page: e.page, message: e.message ?? "", at: e.created_at })),
    },
    complaints: {
      total: complaints.length,
      delivered: complaints.filter((c) => c.status === "sent").length,
      byLevel: tally(complaints.map((c) => c.level as string)),
    },
    funnel: [
      { key: "created", n: cur.length },
      { key: "analysed", n: done.length },
      // Distinct cases at each step (a case can have several letters or events).
      { key: "letters", n: distinct(letters.filter((l) => inRange.has(l.case_id))) },
      { key: "sent", n: distinct(events.filter((e) => inRange.has(e.case_id) && e.type === "sent_to_company")) },
      { key: "escalated", n: distinct(events.filter((e) => inRange.has(e.case_id) && (e.type === "sent_to_irdai" || e.type === "sent_to_ombudsman"))) },
    ],
    rateLimits: tally((ratesQ.data ?? []).flatMap((r) => Array(Math.min(r.count, 1000)).fill(r.bucket as string))),
    recent: cur.slice(0, 12).map((r) => ({
      ref: caseRef(r.id, r.created_at),
      status: r.status,
      verdict: r.verdict,
      reason: r.reason_type,
      confidence: r.reason_confidence,
      insurer: r.insurer ? insurerKey(r.insurer) : null,
      disputed: r.disputed_amount,
      language: r.language,
      ms: r.analysis_ms,
      createdAt: r.created_at,
    })),
  };
}

export type DashboardStats = Awaited<ReturnType<typeof dashboardStats>>;
