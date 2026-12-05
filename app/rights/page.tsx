import type { Metadata } from "next";
import Link from "next/link";
import { BlurFade } from "@/components/ui/BlurFade";
import { Ic, P } from "@/components/ui/icons";
import { getDict } from "@/lib/i18n/server";
import { LINKS } from "@/lib/links";

export const metadata: Metadata = { title: "Your health insurance rights" };

const HREFS = [LINKS.policyholder.href, LINKS.policyholder.href, LINKS.bimaBharosa.href, LINKS.ombudsman.href, LINKS.irdai.href, LINKS.nalsa.href];

export default async function RightsPage() {
  const { d } = await getDict();
  const t = d.rights;
  return (
    <div className="plain-cards">
      <section style={{ padding: "80px 0 56px", position: "relative", overflow: "hidden" }}>
        <div className="wrap split" style={{ alignItems: "end", gap: 48 }}>
          <div className="stack-24">
            <p className="eyebrow">{t.eyebrow}</p>
            <h1 className="display" style={{ fontSize: "clamp(42px, 4.6vw, 66px)" }}>{t.h1}</h1>
          </div>
          <p className="lead">{t.lead}</p>
        </div>
      </section>
      <section style={{ paddingBottom: 96 }}>
        <div className="wrap">
          <ol className="grid-3" style={{ gap: 20 }}>
            {t.rules.map((r, i) => (
              <BlurFade as="li" key={r.title} delay={(i % 3) * 0.06} className="card card-pad stack-16" style={{ height: "100%" }}>
                <div className="row-between">
                  <span className="num" style={{ fontSize: 44, lineHeight: 1, color: "var(--muted)" }}>0{i + 1}</span>
                  <span className="chip">{r.tag}</span>
                </div>
                <h2 className="h4">{r.title}</h2>
                <div className="well stack-8" style={{ padding: "16px 18px" }}>
                  <p className="label muted">{t.means}</p>
                  <p style={{ fontSize: 17, lineHeight: 1.55 }}>{r.means}</p>
                </div>
                <a className="link label" href={HREFS[i]} target="_blank" rel="noopener noreferrer" style={{ marginTop: "auto" }}>
                  {r.src}
                  <Ic d={P.ext} className="ic ic-sm" />
                </a>
              </BlurFade>
            ))}
          </ol>
          <div className="card card-black" style={{ marginTop: 40, padding: "clamp(24px, 4vw, 40px)", display: "flex", flexWrap: "wrap", gap: 24, alignItems: "center", justifyContent: "space-between" }}>
            <div className="stack-8" style={{ maxWidth: 640 }}>
              <h2 className="h3">{t.ctaH}</h2>
              <p className="muted">{t.ctaBody}</p>
            </div>
            <Link className="btn btn-primary btn-lg" href="/check">
              {d.common.cta}
              <Ic d={P.arrow} />
            </Link>
          </div>
          <p className="small muted" style={{ marginTop: 24 }}>{d.common.beware}</p>
        </div>
      </section>
    </div>
  );
}
