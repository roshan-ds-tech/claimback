import Link from "next/link";
import { Ic, P } from "@/components/ui/Icons";
import type { Dict } from "@/lib/i18n/dict";

/** No cases yet: a small drawing of a letter, and the two ways to start. */
export function CasesEmpty({ d }: { d: Dict }) {
  const t = d.cases;
  return (
    <div className="card cases-empty">
      <div className="cases-empty-art" aria-hidden="true">
        <div className="paper cases-empty-paper">
          <div className="bars">
            <span className="u-w-80pct u-h-6" />
            <span className="u-w-100pct u-h-6" />
            <span className="u-w-60pct u-h-6" />
          </div>
        </div>
        <span className="ic-box yellow cases-empty-plus">
          <Ic d={P.plus} className="ic ic-lg" />
        </span>
      </div>
      <h2 className="h3">{t.emptyH}</h2>
      <p className="muted u-maxw-44ch">{t.emptyBody}</p>
      <div className="row u-gap-12 u-justify-center">
        <Link className="btn btn-primary" href="/check">
          {d.common.cta}
        </Link>
        <Link className="btn btn-secondary" href="/case/sample-strong">
          {d.common.sample}
        </Link>
      </div>
    </div>
  );
}
