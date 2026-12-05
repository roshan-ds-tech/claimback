import type { Metadata } from "next";
import Link from "next/link";
import { Ic, P } from "@/components/ui/icons";
import { getDict } from "@/lib/i18n/server";

export const metadata: Metadata = { title: "Check a health insurance policy" };

export default async function PolicyCheckPage() {
  const { d } = await getDict();
  const t = d.policy;
  return (
    <div className="wrap plain-cards" style={{ paddingTop: 80, paddingBottom: 120 }}>
      <div className="split" style={{ alignItems: "end", gap: 48, marginBottom: 56 }}>
        <div className="stack-24">
          <div className="row" style={{ gap: 12 }}>
            <p className="eyebrow">{t.eyebrow}</p>
            <span className="chip chip-yellow">{t.soon}</span>
          </div>
          <h1 className="display" style={{ fontSize: "clamp(42px, 4.6vw, 66px)" }}>{t.h1}</h1>
        </div>
        <p className="lead">{t.lead}</p>
      </div>
      <ol className="grid-3" style={{ gap: 20 }}>
        {t.items.map((it, i) => (
          <li key={it.title} className="card card-pad stack-12">
            <span className="num" style={{ fontSize: 40, lineHeight: 1, color: "var(--muted)" }}>0{i + 1}</span>
            <h2 className="h4">{it.title}</h2>
            <p className="muted" style={{ fontSize: 17 }}>{it.body}</p>
          </li>
        ))}
      </ol>
      <div className="row" style={{ gap: 12, marginTop: 40 }}>
        <Link className="btn btn-primary" href="/check">{d.common.cta}<Ic d={P.arrow} /></Link>
        <Link className="btn btn-secondary" href="/rights">{d.footer.rights}</Link>
      </div>
    </div>
  );
}
