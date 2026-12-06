import Link from "next/link";
import type { Dict } from "@/lib/i18n/dict";
import { Ic, P } from "@/components/ui/Icons";

export function ResultLoading({ d }: { d: Dict }) {
  return (
    <div className="wrap u-pt-36 u-pb-120" aria-busy="true" aria-label={d.result.loading}>
      <span className="skel u-w-220 u-h-18 u-mb-32" />
      <div className="result-grid">
        <div className="stack-24">
          <div className="card u-p-44 u-d-flex u-flexdir-column u-gap-24">
            <span className="skel u-w-240 u-h-46 u-radius-99" />
            <span className="skel u-w-92pct u-h-40" />
            <span className="skel u-w-64pct u-h-40" />
            <span className="skel u-w-100pct u-h-18 u-radius-99" />
            <div className="grid-3">
              <span className="skel u-h-52" />
              <span className="skel u-h-52" />
              <span className="skel u-h-52" />
            </div>
          </div>
          <div className="card card-pad stack-16">
            <span className="skel u-w-40pct u-h-24" />
            <span className="skel u-w-100pct u-h-18" />
            <span className="skel u-w-80pct u-h-18" />
          </div>
          <div className="card card-pad stack-16">
            <span className="skel u-w-50pct u-h-24" />
            <span className="skel u-w-100pct u-h-90" />
            <span className="skel u-w-100pct u-h-90" />
          </div>
        </div>
        <div className="card u-p-24 u-d-flex u-flexdir-column u-gap-16">
          <span className="skel u-w-50pct u-h-16" />
          <span className="skel u-w-90pct u-h-20" />
          <span className="skel u-w-70pct u-h-20" />
          <span className="skel u-w-100pct u-h-44 u-radius-99" />
        </div>
      </div>
    </div>
  );
}

export function ResultNotFound({ d }: { d: Dict }) {
  return (
    <div className="wrap-narrow u-pt-120 u-pb-160">
      <div className="card stack-24 notfound-card">
        <span className="ic-box">
          <svg className="ic ic-lg" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
            <path d="M8.5 8.5l5 5M13.5 8.5l-5 5" />
          </svg>
        </span>
        <h1 className="h2">{d.result.notFound.h}</h1>
        <p className="lead">{d.result.notFound.body}</p>
        <div className="row u-gap-12">
          <Link className="btn btn-primary" href="/check">
            {d.result.notFound.check}
            <Ic d={P.arrow} />
          </Link>
          <Link className="btn btn-secondary" href="/cases">
            {d.result.notFound.cases}
          </Link>
        </div>
      </div>
    </div>
  );
}
