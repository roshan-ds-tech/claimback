import { getDict } from "@/lib/i18n/server";
import Link from "next/link";
import { Ic, P } from "@/components/ui/Icons";

/** Opening: the problem in one paragraph, the two ways in, and how a verdict is made. */
export async function AboutHero() {
  const { d } = await getDict();
  const t = d.pageCopy;

  return (
    <header className="ab-hero">
      <div className="ab-head">
        <p className="eyebrow">{t.aboutClaimBack}</p>
        <h1 className="h2">{t.healthInsuranceClaimRejectedWeHelpFamilies}</h1>
        <p className="lead">
          {t.inIndiaInsurersRejectedOrCutAbout} <b>{t.disputedCrore}</b> {t.ofHealthClaimsIn202324Rejection}
        </p>
        <div className="row u-gap-12">
          <Link className="btn btn-primary" href="/check">
            {t.checkAClaim} <Ic d={P.arrow} />
          </Link>
          <Link className="btn btn-secondary" href="/test-kit">
            {t.testFilesForJudges}
          </Link>
        </div>
      </div>
      <aside className="ab-flow" aria-label={t.howAVerdictIsMade}>
        <p className="ab-flow-k">{t.howAVerdictIsMade}</p>
        <ol>
          <li>
            <span className="ab-dot">{t.ai}</span>
            <div>
              <b>{t.geminiReads}</b>
              <p>{t.letterPolicyDischargeSummaryAndBillBecome}</p>
            </div>
          </li>
          <li className="on">
            <span className="ab-dot">{t.r}</span>
            <div>
              <b>{t.ourRulesDecide}</b>
              <p>{t.classifierClauseSearchAndRulesR1R8}</p>
            </div>
          </li>
          <li>
            <span className="ab-dot">{t.ai}</span>
            <div>
              <b>{t.geminiWrites}</b>
              <p>{t.plainWordsAndTheAppealLetterIn}</p>
            </div>
          </li>
        </ol>
        <p className="ab-flow-f">{t.samePapersSameVerdictEveryTime}</p>
      </aside>
    </header>
  );
}
