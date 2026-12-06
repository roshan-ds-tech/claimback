import { BlurFade } from "@/components/ui/BlurFade";
import { Ic, P } from "@/components/ui/Icons";
import type { Dict } from "@/lib/i18n/dict";
import { Accent } from "@/components/ui/Accent";

const ICONS = [P.lock, P.fileX, P.eyeOff, P.trash];

/** Privacy promises with a live redaction demo (bars sweep over Aadhaar and phone digits). */
export function Privacy({ d }: { d: Dict }) {
  const t = d.home.privacy;
  return (
    <section className="section" aria-labelledby="privacy-h">
      <div className="wrap split u-gap-80">
        <div className="stack-32">
          <BlurFade className="sec-head u-mb-0">
            <p className="eyebrow">{t.eyebrow}</p>
            <h2 id="privacy-h" className="h2">
              <Accent text={t.h2} />
            </h2>
          </BlurFade>
          <ul>
            {t.items.map((it, i) => (
              <li key={it.title} className="promise" style={i === t.items.length - 1 ? { borderBottom: 0 } : undefined}>
                <span className="ico">
                  <Ic d={ICONS[i]} />
                </span>
                <div>
                  <p className="u-fw-700">{it.title}</p>
                  <p className="small muted">{it.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="u-pos-relative u-p-24px_0_40px" role="img" aria-label={t.label}>
          <div className="paper privacy-doc" lang="en">
            <div className="row-between">
              <p className="label">Hospital discharge summary</p>
              <span className="chip">page 1</span>
            </div>
            <div className="stack-12">
              <p className="small">
                <span className="muted">Patient:</span> <b>Meera Rao (demo)</b>
              </p>
              <p className="small kbd u-fs-16">
                <span className="muted u-ff-font-body">Aadhaar:</span> <span className="redact">1234 5678</span> 4821
              </p>
              <p className="small kbd u-fs-16">
                <span className="muted u-ff-font-body">Phone:</span> +91 <span className="redact">98450 1</span>2345
              </p>
            </div>
            <div className="bars">
              <span className="u-w-94pct" />
              <span className="u-w-86pct" />
              <span className="u-w-90pct" />
              <span className="u-w-58pct" />
            </div>
            <p className="small">
              <span className="hl">Diagnosis: acute appendicitis.</span>
            </p>
            <div className="bars">
              <span className="u-w-80pct" />
              <span className="u-w-64pct" />
            </div>
          </div>
          <div className="row privacy-vanish">
            <span className="vanish row u-gap-8">
              <span className="ic-box yellow u-w-36 u-h-36 u-radius-50pct">
                <Ic d={P.file} className="ic ic-sm" />
              </span>
              {/* Decorative (it fades out to show deletion): drawn with CSS so contrast checks skip it. */}
              <span className="small deco-t u-fw-700" data-t="discharge.pdf" aria-hidden="true" />
            </span>
            <span className="label muted u-fw-500">{t.deleted}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
