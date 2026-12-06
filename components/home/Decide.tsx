import { BlurFade } from "@/components/ui/BlurFade";
import { Ic, P } from "@/components/ui/Icons";
import type { Dict } from "@/lib/i18n/dict";
import { Accent } from "@/components/ui/Accent";

function Node({
  icon,
  title,
  sub,
  kind,
  w,
}: {
  icon: string;
  title: string;
  sub: string;
  kind?: "y" | "dark";
  w?: number;
}) {
  return (
    <div className="node" style={w ? { width: w } : undefined}>
      <span className={`orb ${kind ?? ""}`}>
        <Ic d={icon} className="ic ic-lg" />
      </span>
      <span className="lbl stack-8 u-gap-2">
        <b>{title}</b>
        <span className="label muted u-fw-500">{sub}</span>
      </span>
    </div>
  );
}

/** Magic UI "Animated Beam", restyled: one yellow beam travels the pipeline; our engine sits in a yellow-outlined zone. */
export function Decide({ d }: { d: Dict }) {
  const t = d.home.decide;
  return (
    <section className="section" aria-labelledby="decide-h">
      <div className="wrap">
        <BlurFade className="sec-head center">
          <p className="eyebrow">{t.eyebrow}</p>
          <h2 id="decide-h" className="h2">
            <Accent text={t.h2} />
          </h2>
          <p className="lead">{t.lead}</p>
        </BlurFade>
        <div className="pipe u-mt-24" role="list" aria-label={t.h2}>
          <span className="beam2" aria-hidden="true" />
          <span className="beam2 beam-late" aria-hidden="true" />
          <div role="listitem">
            <Node icon={P.file} title={t.docs} sub={t.docsSub} />
          </div>
          <div role="listitem">
            <Node icon={P.scan} title={t.read} sub={t.readSub} />
          </div>
          <div className="zone" role="listitem">
            <Node icon={P.tag} title={t.classifier} sub={t.classifierSub} kind="y" w={140} />
            <Node icon={P.search} title={t.search} sub={t.searchSub} kind="y" w={140} />
            <Node icon={P.rules} title={t.rules} sub={t.rulesSub} kind="y" w={140} />
            <span className="chip chip-yellow tag">{t.engine}</span>
          </div>
          <div role="listitem">
            <Node icon={P.pen} title={t.explain} sub={t.explainSub} />
          </div>
          <div role="listitem">
            <Node icon={P.shield + "M9 12l2 2 4-4"} title={t.verdict} sub={t.verdictSub} kind="dark" />
          </div>
        </div>
        <div className="row u-justify-center u-gap-12px_40px u-mt-72">
          <p className="row small u-gap-10">
            <Ic d={P.check} />
            {t.p1}
          </p>
          <p className="row small u-gap-10">
            <Ic d={P.check} />
            {t.p2}
          </p>
        </div>
      </div>
    </section>
  );
}
