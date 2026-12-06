"use client";
import { useI18n } from "@/lib/i18n/client";
import Link from "next/link";
import { useState } from "react";
import { Ic, P } from "@/components/ui/Icons";
import { inr } from "@/lib/format";

import { fmt } from "@/lib/i18n/dict";

export type KitCard = {
  id: string;
  n: number;
  title: string;
  scenario: string;
  verdict: "strong" | "worth" | "valid";
  reason: string;
  rules: string[];
  why: string;
  claimed: number;
  docs: { kind: "letter" | "policy" | "discharge" | "bill"; file: string }[];
};

/** The six claim files as "case folders", filterable by expected verdict, each runnable in one click. */
export function KitBrowser({ cases, dir }: { cases: KitCard[]; dir: string }) {
  const { d } = useI18n();
  const t = d.pageCopy;
  const VERDICT = d.common.verdictShort;
  const KIND = { letter: t.kitLetter, policy: t.kitPolicy, discharge: t.kitDischarge, bill: t.kitBill };
  const FILTERS = [
    { id: "all", label: t.kitAll },
    ...(["strong", "worth", "valid"] as const).map((id) => ({ id, label: VERDICT[id] })),
  ] as const;

  const [filter, setFilter] = useState<"all" | "strong" | "worth" | "valid">("all");
  const shown = cases.filter((c) => filter === "all" || c.verdict === filter);
  const count = (v: string) => (v === "all" ? cases.length : cases.filter((c) => c.verdict === v).length);

  return (
    <div className="kb">
      <div className="kb-tabs" role="tablist" aria-label={t.filterByExpectedVerdict}>
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            className={`kb-tab ${filter === f.id ? "on" : ""}`}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
            <span className="kb-count">{count(f.id)}</span>
          </button>
        ))}
      </div>

      <ol className="kb-grid">
        {shown.map((c) => (
          <li key={c.id} className={`kb-folder v-${c.verdict}`}>
            <div className="kb-tabtop" aria-hidden="true">
              <span className="mono">
                {t.case} {String(c.n).padStart(2, "0")}
              </span>
            </div>
            <div className="kb-body">
              <span className={`kb-stamp v-${c.verdict}`}>{VERDICT[c.verdict]}</span>
              <h2 className="kb-t">{c.title}</h2>
              <p className="kb-s">{c.scenario}</p>

              <div className="kb-meta">
                <span>
                  {" "}
                  {t.claimed} <b>{inr(c.claimed)}</b>
                </span>
                <span className="kb-rules">
                  {c.rules.map((r) => (
                    <span key={r} className="kb-rule mono">
                      {r}
                    </span>
                  ))}
                </span>
              </div>

              <ul className="kb-docs" aria-label={fmt(t.kitFiles, { n: c.n })}>
                {c.docs.map((d, i) => (
                  <li key={d.file} style={{ ["--i" as string]: i }}>
                    <a href={`${dir}/${d.file}`} download title={fmt(t.kitDownload, { name: d.file })}>
                      <span className="kb-paper" aria-hidden="true">
                        <i />
                        <i />
                        <i />
                      </span>
                      <span className="kb-kind">{KIND[d.kind]}</span>
                      <Ic d={P.download} className="ic ic-sm" />
                    </a>
                  </li>
                ))}
              </ul>

              <details className="kb-why">
                <summary>{t.whyThisVerdict}</summary>
                <p>{c.why}</p>
              </details>

              <div className="kb-actions">
                <Link className="btn btn-primary btn-sm" href={`/check?kit=${c.id}`}>
                  {" "}
                  {t.runThisCase} <Ic d={P.arrow} />
                </Link>
                <span className="small muted">{t.kitAutoLoad}</span>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
