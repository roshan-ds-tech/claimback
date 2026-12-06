import Link from "next/link";
import { Ic, P } from "@/components/ui/Icons";
import type { Dict } from "@/lib/i18n/dict";
import { fmt } from "@/lib/i18n/dict";
import type { CaseItem } from "./types";

/** The case whose insurer reply is due soonest (or overdue), above the list. */
export function UrgentAlert({ item, d }: { item: CaseItem; d: Dict }) {
  const t = d.cases;
  const daysLeft = item.p.next.daysLeft ?? 0;
  const who = item.c.patient ?? "—";
  return (
    <div className="card card-black u-p-18px_22px u-d-flex u-gap-14 u-items-center u-mb-24">
      <span className="ic-box yellow u-w-40 u-h-40">
        <Ic d={P.clock} className="ic ic-sm" />
      </span>
      <p className="u-flex-1 u-minw-0">
        {daysLeft >= 0 ? fmt(t.alert, { who, n: daysLeft }) : fmt(t.alertOverdue, { who })}
      </p>
      <Link className="link small u-c-inherit" href={`/case/${item.c.id}`}>
        {t.open}
      </Link>
    </div>
  );
}
