"use client";
import Link from "next/link";
import { useToast } from "@/components/layout/Providers";
import { downloadBlob } from "@/components/ui/files";
import { Ic, P } from "@/components/ui/Icons";
import { fmtDate } from "@/lib/format";
import { useI18n } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n/dict";
import { icsFor } from "@/lib/appeal/ics";
import { LINKS } from "@/lib/content/links";
import type { plan } from "@/lib/engine/deadlines";
import type { CaseView } from "@/lib/types";

type Plan = ReturnType<typeof plan>;

/** After the letter is sent: the three steps, the reply deadline, a calendar reminder and "they replied". */
export function Tracker({
  view,
  p,
  sentOn,
  onReplied,
}: {
  view: CaseView;
  p: Plan;
  sentOn: string | null;
  onReplied: () => void;
}) {
  const { d } = useI18n();
  const r = d.result;
  const toast = useToast();
  const waiting = p.stage === "waiting_company";
  const daysLeft = p.next.daysLeft;

  const calendar = async () => {
    const date = p.next.date ?? p.companyReplyBy;
    if (!date) return;
    if (!view.is_sample) {
      const res = await fetch(`/api/cases/${view.id}/calendar.ics`);
      if (!res.ok) return toast(r.toast.fail);
      downloadBlob("claimback-deadline.ics", await res.blob());
    } else {
      const ics = icsFor({
        uid: view.id,
        date,
        title: `ClaimBack: reply due for claim ${view.claim_number ?? ""}`,
        description: `If ${view.insurer ?? "the insurer"} has not replied, complain on IRDAI Bima Bharosa: ${LINKS.bimaBharosa.href} or call 155255.`,
        url: `${location.origin}/case/${view.id}`,
      });
      downloadBlob("claimback-deadline.ics", new Blob([ics], { type: "text/calendar" }));
    }
    toast(r.toast.calendar);
  };

  return (
    <div className="rv-track fade-up" aria-live="polite">
      <div className="row-between">
        <p className="rv-track-h">{r.next.tracker}</p>
        {waiting && daysLeft !== null && (
          <span className="chip chip-yellow">{daysLeft >= 0 ? fmt(r.next.left, { n: daysLeft }) : r.next.overdue}</span>
        )}
      </div>
      <ol className="rv-steps">
        <li className="done">
          <span className="d" />
          <div>
            <p>{r.next.steps.sent}</p>
            <p className="small rv-dim">{fmtDate(sentOn)}</p>
          </div>
        </li>
        <li className={waiting ? "on" : "done"}>
          <span className="d" />
          <div>
            <p>{waiting ? r.next.steps.wait : r.next.steps.replied}</p>
            <p className="small rv-dim">{fmt(r.next.steps.waitBy, { date: fmtDate(p.companyReplyBy) })}</p>
          </div>
        </li>
        <li className={waiting ? "" : "on"}>
          <span className="d" />
          <div>
            <p>{r.next.steps.after}</p>
            <p className="small rv-dim">{r.next.steps.afterBody}</p>
            {p.ombudsmanFileBy && (
              <p className="small rv-dim">{fmt(r.next.steps.ombudsmanBy, { date: fmtDate(p.ombudsmanFileBy) })}</p>
            )}
          </div>
        </li>
      </ol>
      <div className="row u-gap-10">
        <button type="button" className="btn btn-sm rv-sent-btn" onClick={calendar}>
          <Ic d={P.cal} />
          {r.next.calendar}
        </button>
        {waiting && (
          <button type="button" className="btn btn-sm rv-ghost" onClick={onReplied}>
            {r.next.replied}
          </button>
        )}
        {!view.is_sample && (
          <Link className="btn btn-sm rv-ghost" href="/cases">
            {r.next.seeCases}
          </Link>
        )}
      </div>
    </div>
  );
}
