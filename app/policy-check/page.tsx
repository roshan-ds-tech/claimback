import type { Metadata } from "next";
import Link from "next/link";
import { Ic, P } from "@/components/ui/Icons";
import { getDict } from "@/lib/i18n/server";

/** Localized browser title for the active language. */
export async function generateMetadata(): Promise<Metadata> {
  const { d } = await getDict();
  return { title: d.pageCopy.metaPolicy };
}

export default async function PolicyCheckPage() {
  const { d } = await getDict();
  const t = d.policy;
  return (
    <div className="wrap plain-cards u-pt-80 u-pb-120">
      <div className="split u-items-end u-gap-48 u-mb-56">
        <div className="stack-24">
          <div className="row u-gap-12">
            <p className="eyebrow">{t.eyebrow}</p>
            <span className="chip chip-yellow">{t.soon}</span>
          </div>
          <h1 className="display page-h1">{t.h1}</h1>
        </div>
        <p className="lead">{t.lead}</p>
      </div>
      <ol className="grid-3 u-gap-20">
        {t.items.map((it, i) => (
          <li key={it.title} className="card card-pad stack-12">
            <span className="num u-fs-40 u-lh-1 u-c-muted">0{i + 1}</span>
            <h2 className="h4">{it.title}</h2>
            <p className="muted u-fs-17">{it.body}</p>
          </li>
        ))}
      </ol>
      <div className="row u-gap-12 u-mt-40">
        <Link className="btn btn-primary" href="/check">
          {d.common.cta}
          <Ic d={P.arrow} />
        </Link>
        <Link className="btn btn-secondary" href="/rights">
          {d.footer.rights}
        </Link>
      </div>
    </div>
  );
}
