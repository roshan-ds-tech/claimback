"use client";
import Link from "next/link";
import { useState } from "react";
import { Ic, P } from "@/components/ui/Icons";
import { inr } from "@/lib/format";
import { VERDICT_SHORT } from "@/lib/content/labels";
import { dict } from "@/lib/i18n/dict";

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

/** The test kit is in English: verdict names come from the English dictionary. */
const VERDICT = dict("en").common.verdictShort;
const KIND = { letter: "Letter", policy: "Policy", discharge: "Discharge", bill: "Bill" } as const;
const FILTERS = [
  { id: "all", label: "All cases" },
  { id: "strong", label: VERDICT_SHORT.strong },
  { id: "worth", label: VERDICT_SHORT.worth },
  { id: "valid", label: VERDICT_SHORT.valid },
] as const;

/** The six claim files as "case folders", filterable by expected verdict, each runnable in one click. */
export function KitBrowser({ cases, dir }: { cases: KitCard[]; dir: string }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const shown = cases.filter((c) => filter === "all" || c.verdict === filter);
  const count = (v: string) => (v === "all" ? cases.length : cases.filter((c) => c.verdict === v).length);

  return (
    <div className="kb">
      <div className="kb-tabs" role="tablist" aria-label="Filter by expected verdict">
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
              <span className="mono">CASE {String(c.n).padStart(2, "0")}</span>
            </div>
            <div className="kb-body">
              <span className={`kb-stamp v-${c.verdict}`}>{VERDICT[c.verdict]}</span>
              <h2 className="kb-t">{c.title}</h2>
              <p className="kb-s">{c.scenario}</p>

              <div className="kb-meta">
                <span>
                  Claimed <b>{inr(c.claimed)}</b>
                </span>
                <span className="kb-rules">
                  {c.rules.map((r) => (
                    <span key={r} className="kb-rule mono">
                      {r}
                    </span>
                  ))}
                </span>
              </div>

              <ul className="kb-docs" aria-label={`Files for case ${c.n}`}>
                {c.docs.map((d, i) => (
                  <li key={d.file} style={{ ["--i" as string]: i }}>
                    <a href={`${dir}/${d.file}`} download title={`Download ${d.file}`}>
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
                <summary>Why this verdict</summary>
                <p>{c.why}</p>
              </details>

              <div className="kb-actions">
                <Link className="btn btn-primary btn-sm" href={`/check?kit=${c.id}`}>
                  Run this case <Ic d={P.arrow} />
                </Link>
                <span className="small muted">4 files load automatically</span>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
