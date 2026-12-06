import Link from "next/link";
import { BADGE_CLS } from "@/components/ui/Icons";
import { PLAN_STEPS } from "@/lib/engine/deadlines";
import { fmtDate, inr } from "@/lib/format";
import type { Dict } from "@/lib/i18n/dict";
import { fmt } from "@/lib/i18n/dict";
import type { CaseItem } from "./types";

/** One case: verdict, stage, amount disputed, days to the next deadline, and progress. */
export function CaseCard({ item, d }: { item: CaseItem; d: Dict }) {
  const t = d.cases;
  const { c, p, stage } = item;
  const daysLeft = p.next.daysLeft;
  return (
    <Link className="card card-pad lift stack-16 u-deco-none u-h-100pct" href={`/case/${c.id}`}>
      <div className="row-between">
        {c.verdict ? (
          <span className={`badge ${BADGE_CLS[c.verdict]}`}>{d.common.verdictShort[c.verdict]}</span>
        ) : (
          <span />
        )}
        <span className="chip">{t.stage[stage]}</span>
      </div>
      <div className="stack-8">
        <p className="h4">{c.treatment ?? fmtDate(c.created_at)}</p>
        <p className="small muted">{c.patient ?? ""}</p>
      </div>
      <div className="grid-2 u-gap-12">
        <div className="stack-8 u-gap-2">
          <p className="label muted u-fw-500">{d.result.disputed}</p>
          <p className="num u-fs-26">{inr(c.disputed_amount ?? c.claimed_amount)}</p>
        </div>
        <div className="stack-8 u-gap-2">
          <p className="label muted u-fw-500">{t.next}</p>
          <p className="num u-fs-26">
            {daysLeft !== null
              ? fmt(daysLeft === 1 ? d.common.day : d.common.days, { n: Math.max(0, daysLeft) })
              : t.none}
          </p>
        </div>
      </div>
      <div className="stack-8">
        <div className="progress">
          <span style={{ width: `${(p.step / PLAN_STEPS) * 100}%` }} />
        </div>
        <p className="label muted u-fw-500">
          {fmt(t.step, { n: p.step })}
          {p.next.date ? ` · ${fmtDate(p.next.date)}` : ""}
        </p>
      </div>
    </Link>
  );
}
