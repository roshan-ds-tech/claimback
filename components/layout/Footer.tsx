import Link from "next/link";
import { LINKS } from "@/lib/content/links";
import type { Dict } from "@/lib/i18n/dict";
import { LogoMark } from "@/components/ui/LogoMark";
import { Wordmark } from "@/components/ui/Wordmark";

export function Footer({ d }: { d: Dict }) {
  const ext = { target: "_blank", rel: "noopener noreferrer" } as const;
  return (
    <footer className="site-footer">
      <div className="wrap stack-48">
        <div className="foot-grid">
          <div className="stack-16">
            <Link className="logo" href="/" aria-label={d.nav.home}>
              <LogoMark id="cb-mark-foot" size={46} />
              <Wordmark height={36} />
            </Link>
            <p className="small muted u-maxw-34ch">{d.footer.tagline}</p>
          </div>
          <nav className="stack-12" aria-label={d.footer.official}>
            <p className="label">{d.footer.official}</p>
            <a className="small" href={LINKS.bimaBharosa.href} {...ext}>
              {d.footer.bima}
            </a>
            <a className="small" href={LINKS.ombudsman.href} {...ext}>
              {d.footer.ombudsman}
            </a>
            <a className="small" href={LINKS.consumer.href} {...ext}>
              {d.footer.consumer}
            </a>
            <a className="small" href={LINKS.helpline.href} {...ext}>
              {d.footer.helpline}
            </a>
            <a className="small" href={LINKS.nalsa.href} {...ext}>
              {d.footer.nalsa}
            </a>
            <a className="small" href={LINKS.policyholder.href} {...ext}>
              {d.footer.policyholder}
            </a>
          </nav>
          <nav className="stack-12" aria-label={d.footer.claimback}>
            <p className="label">{d.footer.claimback}</p>
            <Link className="small" href="/check">
              {d.footer.check}
            </Link>
            <Link className="small" href="/cases">
              {d.footer.cases}
            </Link>
            <Link className="small" href="/rights">
              {d.footer.rights}
            </Link>
            <Link className="small" href="/policy-check">
              {d.footer.policy}
            </Link>
            <Link className="small" href="/about">
              {d.footer.about}
            </Link>
            <Link className="small" href="/test-kit">
              {d.footer.testKit}
            </Link>
          </nav>
          <div className="stack-12">
            <p className="label">{d.footer.safe}</p>
            <p className="small muted">{d.common.beware}</p>
          </div>
        </div>
        <hr className="divider" />
        <div className="row-between small muted">
          <p className="u-fw-700 u-c-text">{d.common.disclaimer}</p>
          <p>{d.footer.built}</p>
        </div>
      </div>
      {/* Decorative: drawn with CSS so assistive tech and contrast checks skip it (the real name is in the logo). */}
      <p className="wordmark" aria-hidden="true">
        <span data-t="Claim" />
        <span className="y" data-t="back" />
      </p>
    </footer>
  );
}
