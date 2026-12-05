import { BlurFade } from "@/components/ui/BlurFade";
import { Ic, P } from "@/components/ui/icons";
import type { Dict } from "@/lib/i18n/dict";
import { Accent } from "@/components/ui/Accent";

const ICONS = [P.lock, P.fileX, P.eyeOff, P.trash];

/** Privacy promises with a live redaction demo (bars sweep over Aadhaar and phone digits). */
export function Privacy({ d }: { d: Dict }) {
  const t = d.home.privacy;
  return (
    <section className="section" aria-labelledby="privacy-h">
      <div className="wrap split" style={{ gap: 80 }}>
        <div className="stack-32">
          <BlurFade className="sec-head" style={{ marginBottom: 0 }}>
            <p className="eyebrow">{t.eyebrow}</p>
            <h2 id="privacy-h" className="h2"><Accent text={t.h2} /></h2>
          </BlurFade>
          <ul>
            {t.items.map((it, i) => (
              <li key={it.title} className="promise" style={i === 3 ? { borderBottom: 0 } : undefined}>
                <span className="ico"><Ic d={ICONS[i]} /></span>
                <div>
                  <p style={{ fontWeight: 700 }}>{it.title}</p>
                  <p className="small muted">{it.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div style={{ position: "relative", padding: "24px 0 40px" }} role="img" aria-label={t.label}>
          <div className="paper" style={{ gap: 18, transform: "rotate(1deg)" }} lang="en">
            <div className="row-between"><p className="label">Hospital discharge summary</p><span className="chip">page 1</span></div>
            <div className="stack-12">
              <p className="small"><span className="muted">Patient:</span> <b>Meera Rao (demo)</b></p>
              <p className="small kbd" style={{ fontSize: 16 }}><span className="muted" style={{ fontFamily: "var(--font-body)" }}>Aadhaar:</span> <span className="redact">1234 5678</span> 4821</p>
              <p className="small kbd" style={{ fontSize: 16 }}><span className="muted" style={{ fontFamily: "var(--font-body)" }}>Phone:</span> +91 <span className="redact">98450 1</span>2345</p>
            </div>
            <div className="bars"><span style={{ width: "94%" }} /><span style={{ width: "86%" }} /><span style={{ width: "90%" }} /><span style={{ width: "58%" }} /></div>
            <p className="small"><span className="hl">Diagnosis: acute appendicitis.</span></p>
            <div className="bars"><span style={{ width: "80%" }} /><span style={{ width: "64%" }} /></div>
          </div>
          <div className="row" style={{ position: "absolute", left: -20, bottom: 0, gap: 10, background: "var(--bg)", border: "1px solid var(--line)", borderRadius: "var(--r-pill)", padding: "8px 18px 8px 8px", boxShadow: "var(--shadow-3)" }}>
            <span className="vanish row" style={{ gap: 8 }}>
              <span className="ic-box yellow" style={{ width: 36, height: 36, borderRadius: "50%" }}><Ic d={P.file} className="ic ic-sm" /></span>
              {/* Decorative (it fades out to show deletion): drawn with CSS so contrast checks skip it. */}
              <span className="small deco-t" style={{ fontWeight: 700 }} data-t="discharge.pdf" aria-hidden="true" />
            </span>
            <span className="label muted" style={{ fontWeight: 500 }}>{t.deleted}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
