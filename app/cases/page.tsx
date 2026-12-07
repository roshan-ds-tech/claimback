import type { Metadata } from "next";
import Link from "next/link";
import { CaseCard } from "@/components/cases/CaseCard";
import { CasesEmpty } from "@/components/cases/CasesEmpty";
import { SaveEmail } from "@/components/cases/SaveEmail";
import type { CaseItem, CaseStage, CaseSummary } from "@/components/cases/types";
import { UrgentAlert } from "@/components/cases/UrgentAlert";
import { Ic, P } from "@/components/ui/Icons";
import { plan } from "@/lib/engine/deadlines";
import { getDict } from "@/lib/i18n/server";
import { hasSupabase, supabaseServer } from "@/lib/supabase/server";

/** Localized browser title for the active language. */
export async function generateMetadata(): Promise<Metadata> {
  const { d } = await getDict();
  return { title: d.pageCopy.metaCases, robots: { index: false } };
}

const MAX_CASES = 50;
const FIELDS =
  "id, status, verdict, patient, treatment, reason_type, disputed_amount, claimed_amount, rejection_date, created_at, case_events(type, happened_on)";

/** This visitor's cases. Row-level security returns only their own (and samples, which are excluded). */
async function myCases(): Promise<CaseSummary[]> {
  if (!hasSupabase()) return [];
  const sb = await supabaseServer();
  const { data, error } = await sb
    .from("cases")
    .select(FIELDS)
    .eq("is_sample", false)
    .order("created_at", { ascending: false })
    .limit(MAX_CASES)
    .returns<CaseSummary[]>();
  if (error) throw new Error("case_list_unavailable");
  return data ?? [];
}

function withPlan(c: CaseSummary): CaseItem {
  const p = plan({ rejectionDate: c.rejection_date, events: c.case_events ?? [], disputed: c.disputed_amount });
  const stage: CaseStage = c.status === "done" ? p.stage : c.status === "error" ? "error" : "analysing";
  return { c, p, stage };
}

export default async function CasesPage() {
  const { d } = await getDict();
  const t = d.cases;
  const items = (await myCases()).map(withPlan);
  const urgent = items.find((r) => r.stage === "waiting_company" && r.p.next.daysLeft !== null);

  return (
    <div className="plain-cards">
      <div className="wrap u-pt-64 u-pb-120">
        <div className="row-between u-mb-40 u-items-end">
          <div className="stack-12">
            <p className="eyebrow">{t.eyebrow}</p>
            <h1 className="h2">{t.h1}</h1>
            <p className="muted u-fs-17">{t.sub}</p>
          </div>
          <Link className="btn btn-primary" href="/check">
            <Ic d={P.plus} />
            {t.new}
          </Link>
        </div>

        {items.length === 0 ? (
          <CasesEmpty d={d} />
        ) : (
          <>
            {urgent && <UrgentAlert item={urgent} d={d} />}
            <ul className="grid-3">
              {items.map((item) => (
                <li key={item.c.id}>
                  <CaseCard item={item} d={d} />
                </li>
              ))}
            </ul>
          </>
        )}
        {hasSupabase() && (
          <div className="u-mt-32">
            <SaveEmail />
          </div>
        )}
      </div>
    </div>
  );
}
