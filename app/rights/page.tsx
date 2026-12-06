import type { Metadata } from "next";
import Link from "next/link";
import { BlurFade } from "@/components/ui/BlurFade";
import { Ic, P } from "@/components/ui/Icons";
import { getDict } from "@/lib/i18n/server";
import { linkHref } from "@/lib/content/links";

/** Cards per row on wide screens; each row fades in left to right. */
const COLUMNS = 3;

/** Localized browser title for the active language. */
export async function generateMetadata(): Promise<Metadata> {
  const { d } = await getDict();
  return { title: d.pageCopy.metaRights };
}

export default async function RightsPage() {
  const { d } = await getDict();
  const t = d.rights;
  return (
    <div className="plain-cards">
      <section className="u-p-80px_0_56px u-pos-relative u-overflow-hidden">
        <div className="wrap split u-items-end u-gap-48">
          <div className="stack-24">
            <p className="eyebrow">{t.eyebrow}</p>
            <h1 className="display page-h1">{t.h1}</h1>
          </div>
          <p className="lead">{t.lead}</p>
        </div>
      </section>
      <section className="u-pb-96">
        <div className="wrap">
          <ol className="grid-3 u-gap-20">
            {t.rules.map((r, i) => (
              <BlurFade
                as="li"
                key={r.title}
                delay={(i % COLUMNS) * 0.06}
                className="card card-pad stack-16 u-h-100pct"
              >
                <div className="row-between">
                  <span className="num u-fs-44 u-lh-1 u-c-muted">0{i + 1}</span>
                  <span className="chip">{r.tag}</span>
                </div>
                <h2 className="h4">{r.title}</h2>
                <div className="well stack-8 u-p-16px_18px">
                  <p className="label muted">{t.means}</p>
                  <p className="u-fs-17 u-lh-1-55">{r.means}</p>
                </div>
                <a className="link label u-mt-auto" href={linkHref(r.link)} target="_blank" rel="noopener noreferrer">
                  {r.src}
                  <Ic d={P.ext} className="ic ic-sm" />
                </a>
              </BlurFade>
            ))}
          </ol>
          <div className="card card-black rights-cta">
            <div className="stack-8 u-maxw-640">
              <h2 className="h3">{t.ctaH}</h2>
              <p className="muted">{t.ctaBody}</p>
            </div>
            <Link className="btn btn-primary btn-lg" href="/check">
              {d.common.cta}
              <Ic d={P.arrow} />
            </Link>
          </div>
          <p className="small muted u-mt-24">{d.common.beware}</p>
        </div>
      </section>
    </div>
  );
}
