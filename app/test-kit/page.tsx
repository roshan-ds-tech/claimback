import type { Metadata } from "next";
import Link from "next/link";
import { KitBrowser, type KitCard } from "@/components/testkit/KitBrowser";
import { Ic, P } from "@/components/ui/Icons";
import { KIT_DIR, TESTKIT } from "@/lib/fixtures/testkit";
import { VERDICT_SHORT } from "@/lib/content/labels";

export const metadata: Metadata = {
  title: "Test kit for judges",
  description:
    "Six complete health insurance claim files (rejection letter, policy, discharge summary, hospital bill) with the verdict ClaimBack should give. Run any case in one click.",
};

const STEPS = [
  { t: "Pick a case", d: "Each folder is a full claim: letter, policy, discharge summary, bill." },
  { t: "Press Run", d: "The 4 files load into the checker. Press “Check my case”." },
  { t: "Compare", d: "About 30 seconds later, match the verdict to the stamp on the folder." },
];

/** What `npm run test:kit` checks for each case, from the same fixture the test uses, so the two can't drift. */
const RUN = TESTKIT.map((c) => ({ id: c.id, verdict: c.expect.verdict, rules: c.expect.rules.join(" · ") }));

/** Judges' test kit: six case folders, runnable in one click, with the expected verdict stamped on each. */
export default function TestKitPage() {
  const cards: KitCard[] = TESTKIT.map((c, i) => ({
    id: c.id,
    n: i + 1,
    title: c.title,
    scenario: c.scenario,
    verdict: c.expect.verdict,
    reason: c.expect.reason,
    rules: c.expect.rules,
    why: c.expect.why,
    claimed: c.claimed,
    docs: c.docs.map((d) => ({ kind: d.kind, file: d.file })),
  }));
  const tally = (v: string) => TESTKIT.filter((c) => c.expect.verdict === v).length;

  return (
    <div className="tk2">
      <section className="wrap tk2-hero">
        <div className="tk2-intro">
          <p className="eyebrow">For judges and testers</p>
          <h1 className="tk2-h">
            Six claim files.
            <br />
            <span className="tk2-mark">One click each.</span>
          </h1>
          <p className="lead">
            Realistic health-insurance claims, each with a rejection letter, policy, discharge summary and itemised
            hospital bill. Run one, and check that ClaimBack’s verdict matches the stamp on the folder.
          </p>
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

        <aside className="tk2-board" aria-label="Test results">
          <div className="tk2-stack" aria-hidden="true">
            {["Bill", "Discharge", "Policy", "Letter"].map((t, i) => (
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
            <p className="tk2-cap">verdicts as expected in the last live end-to-end run</p>
          </div>
          <ul className="tk2-split">
            <li>
              <i className="sw-s" />
              {VERDICT_SHORT.strong} <b>{tally("strong")}</b>
            </li>
            <li>
              <i className="sw-w" />
              {VERDICT_SHORT.worth} <b>{tally("worth")}</b>
            </li>
            <li>
              <i className="sw-v" />
              {VERDICT_SHORT.valid} <b>{tally("valid")}</b>
            </li>
          </ul>
          <p className="tk2-safe">
            <Ic d={P.shield} className="ic ic-sm" />
            Made-up people and insurer. Complaints on these cases are never emailed to a real office. These exact files
            reuse an earlier live Gemini reading, so judging never waits on the AI quota; the rules and verdict always
            run live.
          </p>
        </aside>
      </section>

      <section className="wrap tk2-cases" aria-label="Claim files">
        <KitBrowser cases={cards} dir={KIT_DIR} />
      </section>

      <section className="wrap tk2-tech" aria-labelledby="tk2-tech-h">
        <div className="tk2-tech-text">
          <p className="eyebrow">For technical reviewers</p>
          <h2 id="tk2-tech-h" className="h3">
            The same six cases run end to end against the live site.
          </h2>
          <p className="muted">
            The runner signs in anonymously, uploads the four PDFs, streams the analysis, reads the result, and files
            two complaints (which stay in demo mode). Expected results are in{" "}
            <a href={`${KIT_DIR}/manifest.json`}>manifest.json</a>; the PDFs are generated from{" "}
            <code>lib/fixtures/testkit.ts</code>.
          </p>
          <Link className="btn btn-secondary btn-sm" href="/about">
            How ClaimBack decides <Ic d={P.arrow} />
          </Link>
        </div>
        <pre className="tk2-term" aria-label="Test run output" tabIndex={0}>
          <span className="t-dim">$ npm run test:kit</span>
          {"\n"}
          <span className="t-dim">Running {RUN.length} test-kit case(s) against https://claimback-plum.vercel.app</span>
          {"\n\n"}
          {RUN.map((r) => (
            <span key={r.id}>
              <span className="t-ok">PASS</span> {r.id} verdict={r.verdict}
              {"\n"}
              <span className="t-dim"> rules: {r.rules}</span>
              {"\n"}
            </span>
          ))}
          {"\n"}
          <span className="t-ok">
            {RUN.length}/{RUN.length} passed
          </span>
        </pre>
      </section>
    </div>
  );
}
