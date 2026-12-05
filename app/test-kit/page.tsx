import type { Metadata } from "next";
import Link from "next/link";
import { Ic, P } from "@/components/ui/icons";
import { KIT_DIR, TESTKIT } from "@/lib/testkit";

export const metadata: Metadata = {
  title: "Test kit for judges",
  description: "Six complete health insurance claim files (rejection letter, policy, discharge summary, hospital bill) with the verdict ClaimBack should give.",
};

const VERDICT = { strong: "Strong case", worth: "Worth appealing", valid: "Looks valid" } as const;
const KIND = { letter: "Rejection letter", policy: "Insurance policy", discharge: "Discharge summary", bill: "Hospital bill" } as const;

/** Judges' test kit: download a case, upload it on /check, compare the verdict with the expected one. */
export default function TestKitPage() {
  return (
    <div className="wrap tk">
      <header className="tk-head">
        <p className="eyebrow">For judges and testers</p>
        <h1 className="h2">Test kit: 6 insurance claim files</h1>
        <p className="lead">
          Each case has a rejection letter, the insurance policy, a hospital discharge summary and an itemised hospital bill. Click <b>Run this case now</b>: the files load into the
          checker, you press one button, and you can compare the result with the expected verdict. You can also download the PDFs and upload them yourself on{" "}
          <Link href="/check">Check my claim</Link>.
        </p>
        <ul className="tk-notes small">
          <li>All people, hospitals and the insurer (“Suraksha Health Insurance Co.”) are made up.</li>
          <li>Filing a complaint on these cases is safe: nothing is ever emailed to a real insurer, IRDAI or Ombudsman office.</li>
          <li>Analysis takes about 30 seconds per case. The verdict comes from our rules engine, not from the AI.</li>
        </ul>
      </header>

      <ol className="tk-list">
        {TESTKIT.map((c, i) => (
          <li key={c.id} className="tk-case">
            <div className="tk-top">
              <span className="tk-n mono">{String(i + 1).padStart(2, "0")}</span>
              <div className="stack-8">
                <h2 className="tk-t">{c.title}</h2>
                <p className="small muted">{c.scenario}</p>
              </div>
              <span className={`tk-v v-${c.expect.verdict}`}>{VERDICT[c.expect.verdict]}</span>
            </div>
            <div className="tk-run">
              <Link className="btn btn-primary btn-sm" href={`/check?kit=${c.id}`}>
                Run this case now <Ic d={P.arrow} />
              </Link>
              <span className="small muted">Loads all 4 files into the checker for you. Nothing to download.</span>
            </div>
            <div className="tk-grid">
              <ul className="tk-files" aria-label={`Files for case ${i + 1}`}>
                {c.docs.map((d) => (
                  <li key={d.file}>
                    <a href={`${KIT_DIR}/${d.file}`} download>
                      <Ic d={P.download} className="ic ic-sm" />
                      <span>{KIND[d.kind]}</span>
                      <span className="mono muted">{d.file}</span>
                    </a>
                  </li>
                ))}
              </ul>
              <dl className="tk-expect small">
                <div>
                  <dt>Expected verdict</dt>
                  <dd>{VERDICT[c.expect.verdict]}</dd>
                </div>
                <div>
                  <dt>Reason type</dt>
                  <dd className="mono">{c.expect.reason}</dd>
                </div>
                <div>
                  <dt>Rules that fire</dt>
                  <dd className="mono">{c.expect.rules.join(", ")}</dd>
                </div>
                <div>
                  <dt>Why</dt>
                  <dd>{c.expect.why}</dd>
                </div>
              </dl>
            </div>
          </li>
        ))}
      </ol>

      <p className="small muted tk-foot">
        Expected results as JSON: <a href={`${KIT_DIR}/manifest.json`}>manifest.json</a>. The same cases run end to end against the live site with{" "}
        <code>npm run test:kit</code>.
      </p>
    </div>
  );
}
