import Link from "next/link";
import type { Dict } from "@/lib/i18n/dict";
import { Ic, P } from "@/components/ui/icons";

export function ResultLoading({ d }: { d: Dict }) {
  return (
    <div className="wrap" style={{ paddingTop: 36, paddingBottom: 120 }} aria-busy="true" aria-label={d.result.loading}>
      <span className="skel" style={{ width: 220, height: 18, marginBottom: 32 }} />
      <div className="result-grid">
        <div className="stack-24">
          <div className="card" style={{ padding: 44, display: "flex", flexDirection: "column", gap: 24 }}>
            <span className="skel" style={{ width: 240, height: 46, borderRadius: 99 }} />
            <span className="skel" style={{ width: "92%", height: 40 }} />
            <span className="skel" style={{ width: "64%", height: 40 }} />
            <span className="skel" style={{ width: "100%", height: 18, borderRadius: 99 }} />
            <div className="grid-3">
              <span className="skel" style={{ height: 52 }} />
              <span className="skel" style={{ height: 52 }} />
              <span className="skel" style={{ height: 52 }} />
            </div>
          </div>
          <div className="card card-pad stack-16">
            <span className="skel" style={{ width: "40%", height: 24 }} />
            <span className="skel" style={{ width: "100%", height: 18 }} />
            <span className="skel" style={{ width: "80%", height: 18 }} />
          </div>
          <div className="card card-pad stack-16">
            <span className="skel" style={{ width: "50%", height: 24 }} />
            <span className="skel" style={{ width: "100%", height: 90 }} />
            <span className="skel" style={{ width: "100%", height: 90 }} />
          </div>
        </div>
        <div className="card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 16 }}>
          <span className="skel" style={{ width: "50%", height: 16 }} />
          <span className="skel" style={{ width: "90%", height: 20 }} />
          <span className="skel" style={{ width: "70%", height: 20 }} />
          <span className="skel" style={{ width: "100%", height: 44, borderRadius: 99 }} />
        </div>
      </div>
    </div>
  );
}

export function ResultNotFound({ d }: { d: Dict }) {
  return (
    <div className="wrap-narrow" style={{ paddingTop: 120, paddingBottom: 160 }}>
      <div className="card stack-24" style={{ padding: "clamp(28px, 5vw, 56px)", alignItems: "flex-start" }}>
        <span className="ic-box">
          <svg className="ic ic-lg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /><path d="M8.5 8.5l5 5M13.5 8.5l-5 5" /></svg>
        </span>
        <h1 className="h2">{d.result.notFound.h}</h1>
        <p className="lead">{d.result.notFound.body}</p>
        <div className="row" style={{ gap: 12 }}>
          <Link className="btn btn-primary" href="/check">{d.result.notFound.check}<Ic d={P.arrow} /></Link>
          <Link className="btn btn-secondary" href="/cases">{d.result.notFound.cases}</Link>
        </div>
      </div>
    </div>
  );
}
