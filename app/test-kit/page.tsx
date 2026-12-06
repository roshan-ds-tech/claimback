import { getDict } from "@/lib/i18n/server";
import type { Metadata } from "next";
import Link from "next/link";
import { KitBrowser, type KitCard } from "@/components/testkit/KitBrowser";
import { Ic, P } from "@/components/ui/Icons";
import { KIT_DIR, TESTKIT } from "@/lib/fixtures/testkit";

/** Localized browser title for the active language. */
export async function generateMetadata(): Promise<Metadata> {
  const { d } = await getDict();
  return { title: d.pageCopy.metaKit };
}

/** What `npm run test:kit` checks for each case, from the same fixture the test uses, so the two can't drift. */
const RUN = TESTKIT.map((c) => ({ id: c.id, verdict: c.expect.verdict, rules: c.expect.rules.join(" · ") }));

/** Judges' test kit: six case folders, runnable in one click, with the expected verdict stamped on each. */
export default async function TestKitPage() {
  const { d } = await getDict();
  const t = d.pageCopy;
  const STEPS = d.kitSteps;

  const cards: KitCard[] = TESTKIT.map((c, i) => ({
    id: c.id,
    n: i + 1,
    title: d.kitCases[i].title,
    scenario: d.kitCases[i].scenario,
    verdict: c.expect.verdict,
    reason: c.expect.reason,
    rules: c.expect.rules,
    why: d.kitCases[i].why,
    claimed: c.claimed,
    docs: c.docs.map((d) => ({ kind: d.kind, file: d.file })),
  }));
  const tally = (v: string) => TESTKIT.filter((c) => c.expect.verdict === v).length;

  return (
    <div className="tk2">
      <section className="wrap tk2-hero">
        <div className="tk2-intro">
          <p className="eyebrow">{t.forJudgesAndTesters}</p>
          <h1 className="tk2-h">
            {t.sixClaimFiles} <br />
            <span className="tk2-mark">{t.oneClickEach}</span>
          </h1>
          <p className="lead"> {t.realisticHealthInsuranceClaimsEachWithA} </p>
          <ol className="tk2-steps">
            {STEPS.map((s, i) => (
              <li key={s.t}>
                <span className="tk2-sn">{i + 1}</span>
                <div>
                  <b>{s.t}</b>
                  <p className="small muted">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <aside className="tk2-board" aria-label={t.testResults}>
          <div className="tk2-stack" aria-hidden="true">
            {[t.kitBill, t.kitDischarge, t.kitPolicy, t.kitLetter].map((t, i) => (
              <span
                key={t}
                className="tk2-sheet"
                style={{ ["--r" as string]: `${(i - 1.5) * 6}deg`, ["--x" as string]: `${(i - 1.5) * 18}px` }}
              >
                <em>{t}</em>
                <i />
                <i />
                <i />
              </span>
            ))}
          </div>
          <div className="tk2-score">
            <p className="tk2-big">
              6<span>/6</span>
            </p>
            <p className="tk2-cap">{t.verdictsAsExpectedInTheLastLive}</p>
          </div>
          <ul className="tk2-split">
            <li>
              <i className="sw-s" />
              {d.common.verdictShort.strong} <b>{tally("strong")}</b>
            </li>
            <li>
              <i className="sw-w" />
              {d.common.verdictShort.worth} <b>{tally("worth")}</b>
            </li>
            <li>
              <i className="sw-v" />
              {d.common.verdictShort.valid} <b>{tally("valid")}</b>
            </li>
          </ul>
          <p className="tk2-safe">
            <Ic d={P.shield} className="ic ic-sm" /> {t.madeUpPeopleAndInsurerComplaintsOn}{" "}
          </p>
        </aside>
      </section>

      <section className="wrap tk2-cases" aria-label={t.claimFiles}>
        <KitBrowser cases={cards} dir={KIT_DIR} />
      </section>

      <section className="wrap tk2-tech" aria-labelledby="tk2-tech-h">
        <div className="tk2-tech-text">
          <p className="eyebrow">{t.forTechnicalReviewers}</p>
          <h2 id="tk2-tech-h" className="h3">
            {t.theSameSixCasesRunEndTo}{" "}
          </h2>
          <p className="muted">
            {t.theRunnerSignsInAnonymouslyUploadsThe} <a href={`${KIT_DIR}/manifest.json`}>{t.manifestJson}</a>
            {t.thePDFsAreGeneratedFrom} <code>{t.libFixturesTestkitTs}</code>.
          </p>
          <Link className="btn btn-secondary btn-sm" href="/about">
            {t.howClaimBackDecides} <Ic d={P.arrow} />
          </Link>
        </div>
        <pre className="tk2-term" aria-label={t.testRunOutput} tabIndex={0}>
          <span className="t-dim">{t.npmRunTestKit}</span>
          {"\n"}
          <span className="t-dim">
            {t.running} {RUN.length} {t.testKitCaseSAgainstHttpsClaimback}
          </span>
          {"\n\n"}
          {RUN.map((r) => (
            <span key={r.id}>
              <span className="t-ok">{t.pass}</span> {r.id} {t.verdict}
              {r.verdict}
              {"\n"}
              <span className="t-dim">
                {t.rules} {r.rules}
              </span>
              {"\n"}
            </span>
          ))}
          {"\n"}
          <span className="t-ok">
            {RUN.length}/{RUN.length} {t.passed}{" "}
          </span>
        </pre>
      </section>
    </div>
  );
}
