import type { Metadata } from "next";
import Link from "next/link";
import { SaveEmail } from "@/components/cases/SaveEmail";
import { BADGE_CLS, Ic, P } from "@/components/ui/icons";
import { fmtDate, inr } from "@/lib/format";
import { fmt } from "@/lib/i18n/dict";
import { getDict } from "@/lib/i18n/server";
import { plan } from "@/lib/rules";
import { hasSupabase, supabaseServer } from "@/lib/supabase/server";
import type { CaseEvent, Verdict } from "@/lib/types";

export const metadata: Metadata = { title: "My insurance cases", robots: { index: false } };

type Row = { id: string; status: string; verdict: Verdict | null; patient: string | null; treatment: string | null; reason_type: string | null; disputed_amount: number | null; claimed_amount: number | null; rejection_date: string | null; created_at: string; case_events: CaseEvent[] };

async function myCases(): Promise<Row[]> {
  if (!hasSupabase()) return [];
  const sb = await supabaseServer();
  // One query, no separate user lookup: row-level security returns only this visitor's cases
  // (and samples, which we exclude). No session → no rows.
  const { data } = await sb
    .from("cases")
    .select("id, status, verdict, patient, treatment, reason_type, disputed_amount, claimed_amount, rejection_date, created_at, case_events(type, happened_on)")
    .eq("is_sample", false)
    .order("created_at", { ascending: false })
    .limit(50);
  return (data ?? []) as Row[];
}

export default async function CasesPage() {
  const { d } = await getDict();
  const t = d.cases;
  const cases = await myCases();
  const rows = cases.map((c) => {
    const p = plan({ rejectionDate: c.rejection_date, events: c.case_events ?? [], disputed: c.disputed_amount });
    const stage = c.status === "done" ? p.stage : c.status === "error" ? "error" : "analysing";
    return { c, p, stage };
  });
  const urgent = rows.find((r) => r.stage === "waiting_company" && r.p.next.daysLeft !== null);

  return (
    <div className="plain-cards">
    <div className="wrap" style={{ paddingTop: 64, paddingBottom: 120 }}>
      <div className="row-between" style={{ marginBottom: 40, alignItems: "end" }}>
        <div className="stack-12">
          <p className="eyebrow">{t.eyebrow}</p>
          <h1 className="h2">{t.h1}</h1>
          <p className="muted" style={{ fontSize: 17 }}>{t.sub}</p>
        </div>
        <Link className="btn btn-primary" href="/check">
          <Ic d={P.plus} />
          {t.new}
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="card" style={{ padding: "clamp(32px, 6vw, 80px)", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 20, borderStyle: "dashed", borderWidth: 2, boxShadow: "none" }}>
          <div style={{ position: "relative", width: 120, height: 104 }} aria-hidden="true">
            <div className="paper" style={{ position: "absolute", left: 8, top: 0, width: 82, height: 100, padding: 14, transform: "rotate(-6deg)", boxShadow: "var(--shadow-2)" }}>
              <div className="bars"><span style={{ width: "80%", height: 6 }} /><span style={{ width: "100%", height: 6 }} /><span style={{ width: "60%", height: 6 }} /></div>
            </div>
            <span className="ic-box yellow" style={{ position: "absolute", right: 0, bottom: 0, width: 52, height: 52, borderRadius: 16 }}><Ic d={P.plus} className="ic ic-lg" /></span>
          </div>
          <h2 className="h3">{t.emptyH}</h2>
          <p className="muted" style={{ maxWidth: "44ch" }}>{t.emptyBody}</p>
          <div className="row" style={{ gap: 12, justifyContent: "center" }}>
            <Link className="btn btn-primary" href="/check">{d.common.cta}</Link>
            <Link className="btn btn-secondary" href="/case/sample-strong">{d.common.sample}</Link>
          </div>
        </div>
      ) : (
        <>
          {urgent && (
            <div className="card card-black" style={{ padding: "18px 22px", display: "flex", gap: 14, alignItems: "center", marginBottom: 24 }}>
              <span className="ic-box yellow" style={{ width: 40, height: 40 }}><Ic d={P.clock} className="ic ic-sm" /></span>
              <p style={{ flex: 1, minWidth: 0 }}>
                {(urgent.p.next.daysLeft ?? 0) >= 0
                  ? fmt(t.alert, { who: urgent.c.patient ?? "—", n: urgent.p.next.daysLeft ?? 0 })
                  : fmt(t.alertOverdue, { who: urgent.c.patient ?? "—" })}
              </p>
              <Link className="link small" style={{ color: "inherit" }} href={`/case/${urgent.c.id}`}>{t.open}</Link>
            </div>
          )}
          <ul className="grid-3">
            {rows.map(({ c, p, stage }) => (
              <li key={c.id}>
                <Link className="card card-pad lift stack-16" href={`/case/${c.id}`} style={{ textDecoration: "none", height: "100%" }}>
                  <div className="row-between">
                    {c.verdict ? <span className={`badge ${BADGE_CLS[c.verdict]}`}>{d.common.verdictShort[c.verdict]}</span> : <span />}
                    <span className="chip">{t.stage[stage as keyof typeof t.stage]}</span>
                  </div>
                  <div className="stack-8">
                    <p className="h4">{c.treatment ?? fmtDate(c.created_at)}</p>
                    <p className="small muted">{c.patient ?? ""}</p>
                  </div>
                  <div className="grid-2" style={{ gap: 12 }}>
                    <div className="stack-8" style={{ gap: 2 }}>
                      <p className="label muted" style={{ fontWeight: 500 }}>{d.result.disputed}</p>
                      <p className="num" style={{ fontSize: 26 }}>{inr(c.disputed_amount ?? c.claimed_amount)}</p>
                    </div>
                    <div className="stack-8" style={{ gap: 2 }}>
                      <p className="label muted" style={{ fontWeight: 500 }}>{t.next}</p>
                      <p className="num" style={{ fontSize: 26 }}>{p.next.daysLeft !== null ? fmt(p.next.daysLeft === 1 ? d.common.day : d.common.days, { n: Math.max(0, p.next.daysLeft) }) : t.none}</p>
                    </div>
                  </div>
                  <div className="stack-8">
                    <div className="progress"><span style={{ width: `${(p.step / 5) * 100}%` }} /></div>
                    <p className="label muted" style={{ fontWeight: 500 }}>{fmt(t.step, { n: p.step })}{p.next.date ? ` · ${fmtDate(p.next.date)}` : ""}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {hasSupabase() && (
        <div style={{ marginTop: 32 }}>
          <SaveEmail />
        </div>
      )}
    </div>
    </div>
  );
}
