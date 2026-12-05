"use client";
import Link from "next/link";
import { Ic, P } from "@/components/ui/icons";
import { Marker } from "@/components/ui/Marker";
import { RevealLines } from "@/components/ui/Reveal";
import { useI18n } from "@/lib/i18n/client";

/** Final call to action: one oversized line with the highlighter. */
export function FinalCta() {
  const { d } = useI18n();
  const t = d.home.final2;
  return (
    <section className="final2" aria-labelledby="final-h">
      <span className="dots" aria-hidden="true" style={{ WebkitMaskImage: "radial-gradient(ellipse 60% 70% at 50% 40%, #000 10%, transparent 70%)", maskImage: "radial-gradient(ellipse 60% 70% at 50% 40%, #000 10%, transparent 70%)" }} />
      <div className="wrap stack-32" style={{ alignItems: "center", textAlign: "center", position: "relative" }}>
        <RevealLines
          as="h2"
          className="mega"
          lines={[
            <span key="a" id="final-h">
              {t.a}{" "}
              <Marker delay={0.7}>
                <span className="serif-i">{t.b}</span>
              </Marker>
            </span>,
          ]}
        />
        <p className="lead" style={{ maxWidth: "40ch" }}>{t.lead}</p>
        <div className="row stack-sm-full" style={{ gap: 12, justifyContent: "center" }}>
          <Link className="btn btn-primary btn-lg" href="/check">{d.home.hero2.cta}<Ic d={P.arrow} /></Link>
          <Link className="btn btn-secondary btn-lg" href="/case/sample-strong">{d.home.hero2.example}</Link>
        </div>
      </div>
    </section>
  );
}
