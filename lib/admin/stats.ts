import "server-only";
import { caseRef, istDay } from "@/lib/format";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { isVerdict } from "@/lib/types";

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

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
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
/** Totals per key, largest first (same order rules as tally). */
const sumByKey = (xs: { key: string; n: number }[]) => {
  const m = new Map<string, number>();
  for (const x of xs) m.set(x.key, (m.get(x.key) ?? 0) + x.n);
  return [...m].map(([key, n]) => ({ key, n })).sort((a, b) => b.n - a.n);
};
/** One runaway counter can't swamp the chart. */
const MAX_COUNT_PER_BUCKET = 1000;
/** "Suraksha Health Insurance Co. Ltd" and "SURAKSHA HEALTH INSURANCE CO" count as one insurer. */
const insurerKey = (s: string) =>
  s
    .replace(/\(.*?\)/g, "")
    .replace(/\b(co|company|ltd|limited|pvt|private|inc)\b\.?/gi, "")
    .replace(/[.,]/g, "")
    .replace(/\s+/g, " ")
    .trim();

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

type TelemetryRow = {
  kind: string;
  name: string;
  value: number | null;
  rating: string | null;
  page: string;
  message: string | null;
  device: string | null;
  created_at: string;
};
const VITALS = ["LCP", "INP", "CLS", "FCP", "TTFB"] as const;

/** Core Web Vitals at the 75th percentile (Google's assessment point), with the share of "good" visits. */
function vitalsFrom(tele: TelemetryRow[]) {
  return VITALS.map((name) => {
    const v = tele.filter((t) => t.kind === "vital" && t.name === name && typeof t.value === "number");
    const values = v.map((t) => t.value ?? 0); // all numbers, filtered above
    const mobile = v.filter((t) => t.device === "mobile").map((t) => t.value ?? 0);
    return {
      name,
      samples: v.length,
      p75: quantile(values, 0.75),
      p75Mobile: mobile.length ? quantile(mobile, 0.75) : null,
      good: v.length ? v.filter((t) => t.rating === "good").length / v.length : 0,
    };
  });
}

type Day = { day: string; strong: number; worth: number; valid: number; other: number; errors: number };

/** Cases per India day, by outcome, oldest first, with empty days included. */
function dailySeries(cur: Row[], range: number, now: number): Day[] {
  const days: Day[] = [];
  for (let i = range - 1; i >= 0; i--)
    days.push({ day: istDay(now - i * DAY), strong: 0, worth: 0, valid: 0, other: 0, errors: 0 });
  const byDay = new Map(days.map((d) => [d.day, d]));
  for (const r of cur) {
    const d = byDay.get(istDay(Date.parse(r.created_at)));
    if (!d) continue;
    if (r.status === "error") d.errors++;
    else if (r.verdict) d[r.verdict]++;
    else d.other++;
  }
  return days;
}

/** The user journey for cases started this period: distinct cases at each step (a case can have several letters or events). */
function funnelCounts(
  cur: Row[],
  done: Row[],
  letters: { case_id: string }[],
  events: { case_id: string; type: string }[],
) {
  const inRange = new Set(cur.map((r) => r.id));
  const distinct = (xs: { case_id: string }[]) =>
    new Set(xs.filter((x) => inRange.has(x.case_id)).map((x) => x.case_id)).size;
  return [
    { key: "created", n: cur.length },
    { key: "analysed", n: done.length },
    { key: "letters", n: distinct(letters) },
    { key: "sent", n: distinct(events.filter((e) => e.type === "sent_to_company")) },
    {
      key: "escalated",
      n: distinct(events.filter((e) => e.type === "sent_to_irdai" || e.type === "sent_to_ombudsman")),
    },
  ];
}

/** Analysed cases per insurer (spellings merged) with the amount disputed, top 6. */
function insurerTable(done: Row[]) {
  const insurers = new Map<string, { name: string; n: number; disputed: number }>();
  for (const r of done) {
    if (!r.insurer) continue;
    const k = insurerKey(r.insurer).toLowerCase();
    const e = insurers.get(k) ?? { name: insurerKey(r.insurer), n: 0, disputed: 0 };
    e.n++;
    e.disputed += Number(r.disputed_amount ?? 0);
    insurers.set(k, e);
  }
  return [...insurers.values()].sort((a, b) => b.n - a.n).slice(0, TOP_INSURERS);
}
const TOP_INSURERS = 6;

/** Rows are capped so one dashboard load stays fast, whatever the traffic. */
const MAX_ROWS = 10_000;
const MAX_TELEMETRY_ROWS = 20_000;

/** Everything the dashboard needs, in one round of parallel queries: this period, the one before, and totals. */
async function fetchRows(since: Date, before: Date, hour: string) {
  const sb = supabaseAdmin();
  const [casesQ, totalQ, lettersQ, eventsQ, ratesQ, samplesQ, complaintsQ, telemetryQ] = await Promise.all([
    sb
      .from("cases")
      .select(
        "id,status,verdict,reason_type,reason_confidence,needs_check,language,insurer,disputed_amount,error,created_at,analysis_ms",
      )
      .eq("is_sample", false)
      .gte("created_at", before.toISOString())
      .order("created_at", { ascending: false })
      .limit(MAX_ROWS),
    sb.from("cases").select("id", { count: "exact", head: true }).eq("is_sample", false),
    sb.from("letters").select("case_id,created_at").gte("created_at", since.toISOString()).limit(MAX_ROWS),
    sb.from("case_events").select("case_id,type,created_at").gte("created_at", since.toISOString()).limit(MAX_ROWS),
    sb.from("rate_limits").select("bucket,count").eq("window_start", hour),
    sb.from("cases").select("id", { count: "exact", head: true }).eq("is_sample", true),
    sb.from("complaints").select("level,status").gte("created_at", since.toISOString()).limit(MAX_ROWS),
    sb
      .from("telemetry")
      .select("kind,name,value,rating,page,message,device,created_at")
      .gte("created_at", since.toISOString())
      .order("created_at", { ascending: false })
      .limit(MAX_TELEMETRY_ROWS),
  ]);
  return { casesQ, totalQ, lettersQ, eventsQ, ratesQ, samplesQ, complaintsQ, telemetryQ };
}

export async function dashboardStats(range: Range, now = Date.now()) {
  const since = new Date(now - range * DAY);
  const before = new Date(now - 2 * range * DAY);
  const hour = new Date(Math.floor(now / HOUR) * HOUR).toISOString();
  const { casesQ, totalQ, lettersQ, eventsQ, ratesQ, samplesQ, complaintsQ, telemetryQ } = await fetchRows(
    since,
    before,
    hour,
  );
  const tele: TelemetryRow[] = telemetryQ.error ? [] : (telemetryQ.data ?? []);
  const vitals = vitalsFrom(tele);
  const clientErrors = tele.filter((t) => t.kind === "error");
  const complaints = complaintsQ.error ? [] : (complaintsQ.data ?? []);
  if (casesQ.error) throw new Error(`cases: ${casesQ.error.message}`);

  const all: Row[] = (casesQ.data ?? []).map((r) => ({ ...r, verdict: isVerdict(r.verdict) ? r.verdict : null }));
  const cur = all.filter((r) => Date.parse(r.created_at) >= since.getTime());
  const prev = all.filter((r) => Date.parse(r.created_at) < since.getTime());
  const s = summary(cur);
  const p = summary(prev);

  const days = dailySeries(cur, range, now);

  const done = cur.filter((r) => r.status === "done");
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
    verdicts: {
      strong: done.filter((r) => r.verdict === "strong").length,
      worth: done.filter((r) => r.verdict === "worth").length,
      valid: done.filter((r) => r.verdict === "valid").length,
    },
    reasons: tally(done.map((r) => r.reason_type)),
    languages: tally(cur.map((r) => r.language)),
    errors: tally(cur.filter((r) => r.status === "error").map((r) => r.error ?? "unknown")),
    insurers: insurerTable(done),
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
    funnel: funnelCounts(cur, done, lettersQ.data ?? [], eventsQ.data ?? []),
    rateLimits: sumByKey(
      (ratesQ.data ?? []).map((r) => ({ key: r.bucket as string, n: Math.min(r.count, MAX_COUNT_PER_BUCKET) })),
    ),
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
