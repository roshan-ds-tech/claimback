import Link from "next/link";
import { Ic, P } from "@/components/ui/Icons";

/** Opening: the problem in one paragraph, the two ways in, and how a verdict is made. */
export function AboutHero() {
  return (
    <header className="ab-hero">
      <div className="ab-head">
        <p className="eyebrow">About ClaimBack</p>
        <h1 className="h2">Health insurance claim rejected? We help families fight back, for free.</h1>
        <p className="lead">
          In India, insurers rejected or cut about <b>₹26,000 crore</b> of health claims in 2023–24. Rejection letters
          are full of clauses most people can’t read, so families give up, even when the rules are on their side.
          ClaimBack reads the letter, checks it against the policy and the regulator’s rules, explains it simply, and
          files the complaint.
        </p>
        <div className="row u-gap-12">
          <Link className="btn btn-primary" href="/check">
            Check a claim <Ic d={P.arrow} />
          </Link>
          <Link className="btn btn-secondary" href="/test-kit">
            Test files for judges
          </Link>
        </div>
      </div>
      <aside className="ab-flow" aria-label="How a verdict is made">
        <p className="ab-flow-k">How a verdict is made</p>
        <ol>
          <li>
            <span className="ab-dot">AI</span>
            <div>
              <b>Gemini reads</b>
              <p>Letter, policy, discharge summary and bill become facts and exact quotes.</p>
            </div>
          </li>
          <li className="on">
            <span className="ab-dot">R</span>
            <div>
              <b>Our rules decide</b>
              <p>Classifier, clause search and rules R1–R8. No AI in this step.</p>
            </div>
          </li>
          <li>
            <span className="ab-dot">AI</span>
            <div>
              <b>Gemini writes</b>
              <p>Plain words and the appeal letter, in English, ಕನ್ನಡ or हिंदी.</p>
            </div>
          </li>
        </ol>
        <p className="ab-flow-f">Same papers → same verdict, every time.</p>
      </aside>
    </header>
  );
}
