import type { Metadata } from "next";
import Link from "next/link";
import { Ic, P } from "@/components/ui/icons";

export const metadata: Metadata = {
  title: "About ClaimBack: how it works",
  description:
    "ClaimBack helps Indian families challenge rejected health insurance claims: it reads the rejection letter, decides with fixed rules if it is fair, explains it in simple words, and files the complaint. How it works, in simple words and in technical detail.",
};

const STEPS = [
  { n: "1", t: "Upload the letter", d: "A phone photo of the rejection letter is enough. Adding the policy, discharge summary and hospital bill gives better results." },
  { n: "2", t: "Get a clear answer", d: "In about 30 seconds: Strong case, Worth appealing or Looks valid. Every reason quotes the exact line and page from your own papers." },
  { n: "3", t: "Complain from here", d: "A ready letter, sent by email to the insurer, IRDAI or the Insurance Ombudsman. We track the deadlines and remind you to escalate." },
];

const FEATURES = [
  ["Plain-language verdict", "Strong, Worth appealing or Looks valid, with the money at stake."],
  ["Proof from your papers", "Each reason shows the exact line and page it relies on."],
  ["Complaint filed for you", "Emailed to the insurer's grievance officer, IRDAI or one of 17 Ombudsman offices. Replies go to the family."],
  ["Ombudsman form, filled in", "A PDF in the Rule 14 format, attached automatically."],
  ["Ask about your policy", "Type or speak a question; answers quote only your documents."],
  ["Deadlines and reminders", "A tracker for every step, and an email when it's time to escalate."],
  ["Three languages", "English, ಕನ್ನಡ and हिंदी, with read-aloud."],
  ["Private by design", "No sign-up. Files are deleted right after reading. Aadhaar and phone numbers are masked."],
];

const RULES = [
  ["R1", "5-year moratorium", "After 60 months of continuous cover, non-disclosure can't be used without proven fraud."],
  ["R2", "Pre-existing disease cap", "The waiting period for pre-existing diseases can't exceed 36 months."],
  ["R3", "Accidents", "The first 30-day waiting period doesn't apply to accidents."],
  ["R4", "Unrelated illness", "Treatment unrelated to the cited old illness can't be refused for it."],
  ["R5", "Room rent", "Proportionate cuts can't touch medicines, implants or consumables."],
  ["R6", "Missing papers", "A claim can't simply be closed for documents that can be sent later."],
  ["R7", "Vague reasons", "A rejection should name the clause; vague or non-payable cuts need an item list."],
  ["R8", "Clear exclusions", "If the policy excludes the treatment in plain words, ClaimBack says the rejection looks valid."],
];

const STACK = [
  ["Frontend", "Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Motion"],
  ["AI: reading and writing only", "Google Gemini via @google/genai, JSON-schema output validated with zod, model fallback"],
  ["Decision engine (no AI)", "Rules R1–R8 and deadlines D1–D2 in TypeScript; k-NN classifier on gte-small embeddings; pgvector clause search"],
  ["Data", "Supabase Postgres with pgvector, private Storage, anonymous Auth, row-level security on every table"],
  ["Email", "Resend with a verified domain; reply-to and copy go to the family"],
  ["Hosting and quality", "Vercel (Mumbai region), GitHub Actions CI, 90 automated tests and a live end-to-end test kit"],
];

/** The three Gemini prompts (excerpts from lib/gemini.ts), with how each is constrained and checked. */
const PROMPTS = [
  {
    name: "1 · READ",
    job: "Turn photos and PDFs into facts and exact quotes",
    excerpt:
      "Quote, never paraphrase, in every \"text\", \"their_words\", \"letter_reason_text\" and evidence field. Copy words exactly.\nUse null when a fact is not in the documents. Never guess.\n…\nDo not decide whether the rejection is fair. Only read.",
    output: "JSON matching a strict schema: dates, amounts, reasons, diagnosis, clauses, page-level evidence",
    guard: "Schema-enforced output, zod validation, Aadhaar and phone masking before anything is saved",
    fallback: "Retry, then the next Gemini model; an unreadable upload gets clear photo tips, and the files are still deleted",
  },
  {
    name: "2 · WRITE",
    job: "Explain the engine's decision and draft the letter",
    excerpt:
      "A rules engine has ALREADY decided this case. You must not change its verdict or add facts.\n…\n\"reasons\": one item per finding above, same order, same \"key\", max 3.\n…\nStyle: short sentences of at most 15 words. Simple words, about a 6th-grade reading level.",
    output: "Verdict sentence, 2-line meaning, one plain reason per finding, jargon glossary, appeal letter in EN/KN/HI",
    guard: "Only findings from our rules are passed in; reasons without a matching finding key are dropped",
    fallback: "Hand-written templates in all three languages; the verdict and proof are unchanged",
  },
  {
    name: "3 · ASK",
    job: "Answer a family's question from their own documents",
    excerpt:
      "Use ONLY the sources below. They are the family's own documents.\nIf the sources don't answer the question, set found=false and say so in one sentence, then suggest asking the insurer in writing.\n…\nCite 1 to 3 sources: copy the exact supporting words (in their original language) into \"quote\".",
    output: "Answer in the user's language plus 1–3 citations, each a source id and an exact quote",
    guard: "Every quote is checked word for word against the source it names; unmatched quotes are dropped",
    fallback: "No matching quote: the answer is marked \"confirm with your insurer\"; quota exhausted: a clear \"busy\" message",
  },
];

/** One section: title (and optional kicker) in a left column, content on the right. */
function Sec({ id, kicker, title, children }: { id: string; kicker?: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="ab-sec">
      <div className="ab-side">
        {kicker && <p className="eyebrow">{kicker}</p>}
        <h2 id={id} className="h3">
          {title}
        </h2>
      </div>
      <div className="ab-main">{children}</div>
    </section>
  );
}

/** About: what ClaimBack is, in simple words for people and in detail for technical and AI reviewers. */
export default function AboutPage() {
  return (
    <div className="plain-cards">
      <article className="wrap ab">
        <header className="ab-hero">
          <div className="ab-head">
          <p className="eyebrow">About ClaimBack</p>
          <h1 className="h2">Health insurance claim rejected? We help families fight back, for free.</h1>
          <p className="lead">
            In India, insurers rejected or cut about <b>₹26,000 crore</b> of health claims in 2023–24. Rejection letters are full of clauses most people can’t read, so families give up, even when the
            rules are on their side. ClaimBack reads the letter, checks it against the policy and the regulator’s rules, explains it simply, and files the complaint.
          </p>
          <div className="row" style={{ gap: 12 }}>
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

        <Sec id="ab-how" title="How it works, in 3 steps">
          <ol className="ab-steps">
            {STEPS.map((s) => (
              <li key={s.n} className="card card-pad">
                <span className="ab-n">{s.n}</span>
                <h3 className="h4">{s.t}</h3>
                <p className="muted">{s.d}</p>
              </li>
            ))}
          </ol>
        </Sec>

        <Sec id="ab-trust" title="Why the answer can be trusted">
          <p className="ab-trust">
            <b>AI reads and writes. Rules decide.</b> Gemini turns the documents into text and explains the result in simple words. The verdict itself comes from fixed rules based on IRDAI
            regulations, so the same papers always get the same answer, and every reason points to a real line in the family’s own documents.
          </p>
        </Sec>

        <Sec id="ab-feat" title="What families get">
          <ul className="ab-feats">
            {FEATURES.map(([t, d]) => (
              <li key={t}>
                <Ic d={P.check} />
                <div>
                  <b>{t}.</b> <span className="muted">{d}</span>
                </div>
              </li>
            ))}
          </ul>
        </Sec>

        <Sec id="ab-prompts" kicker="Prompt engineering" title="How we prompt Gemini">
          <p className="muted ab-lead">
            Three prompts, each with one narrow job, a strict output schema and a check on the result. The model is never asked to decide whether a rejection is fair.
          </p>
          <div className="ab-prompts">
            {PROMPTS.map((pr) => (
              <article key={pr.name} className="ab-prompt">
                <header>
                  <span className="mono ab-pn">{pr.name}</span>
                  <span className="ab-pjob">{pr.job}</span>
                </header>
                <pre className="ab-pq" tabIndex={0}>{pr.excerpt}</pre>
                <dl>
                  <div>
                    <dt>Output</dt>
                    <dd>{pr.output}</dd>
                  </div>
                  <div>
                    <dt>Guardrail</dt>
                    <dd>{pr.guard}</dd>
                  </div>
                  <div>
                    <dt>If it fails</dt>
                    <dd>{pr.fallback}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
          <ul className="ab-feats">
            {[
              "Temperature 0 for reading and answering; minimal “thinking” for speed, so the pipeline isn't slowed by reasoning it doesn't need.",
              "JSON Schema in the request (responseJsonSchema) plus zod validation on the response: malformed output never reaches the user.",
              "Quotes are copied, never paraphrased, then matched word for word against the document before they are shown.",
              "The writing prompt receives only the engine’s findings and the verdict, so it can explain them but cannot invent new reasons.",
              "Model discovery and fallback across Gemini Flash versions, retries with backoff, and a circuit breaker when the quota runs out.",
            ].map((t) => (
              <li key={t}>
                <Ic d={P.check} />
                <div className="muted">{t}</div>
              </li>
            ))}
          </ul>
        </Sec>

        <hr className="divider" />

        <Sec id="ab-tech" kicker="For technical reviewers" title="Architecture">
          <ol className="ab-pipe">
            <li>
              <b>Upload.</b> The browser uploads files straight to private Supabase Storage with signed URLs. Files are typed by their first bytes, and deleted as soon as reading ends.
            </li>
            <li>
              <b>Read (AI).</b> Gemini extracts facts and exact quotes as JSON, against a schema, validated with zod. Personal numbers are masked before anything is saved.
            </li>
            <li>
              <b>Decide (no AI).</b> A k-nearest-neighbour classifier on gte-small embeddings (pgvector, 90 labelled examples) names the rejection reason. A pgvector search finds the matching policy
              clauses. Rules R1–R8 produce findings and the verdict; D1–D2 compute deadlines and the next office.
            </li>
            <li>
              <b>Write (AI).</b> Gemini explains the engine’s findings and drafts the letter in the chosen language. If Gemini is unavailable, templates take over; the verdict never depends on it.
            </li>
            <li>
              <b>Act.</b> The complaint is emailed from the portal to fixed official addresses only. A pre-filled Ombudsman form is attached. Events drive the deadline tracker, and a daily job sends
              escalation reminders.
            </li>
            <li>
              <b>Ask.</b> Questions are answered only from the case’s documents. Every quote the AI cites is checked word for word against its source, and unmatched quotes are dropped.
            </li>
          </ol>

          <h3 className="h4 ab-sub">The rules engine</h3>
          <div className="ab-table-wrap">
            <table className="ab-table">
              <thead>
                <tr>
                  <th scope="col">Rule</th>
                  <th scope="col">Name</th>
                  <th scope="col">What it checks</th>
                </tr>
              </thead>
              <tbody>
                {RULES.map(([id, name, what]) => (
                  <tr key={id}>
                    <td className="mono">{id}</td>
                    <td>{name}</td>
                    <td className="muted">{what}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h3 className="h4 ab-sub">Technology</h3>
          <dl className="ab-stack">
            {STACK.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>

          <h3 className="h4 ab-sub">Reliability, safety and privacy</h3>
          <ul className="ab-feats">
            {[
              "Circuit breakers on Gemini, embeddings and email; the app fails fast and falls back instead of hanging.",
              "Rate limits per IP (API gateway) and per user (Postgres); request ids in every log line.",
              "Row-level security on every table; anonymous sessions; no names or documents in the admin dashboard.",
              "Complaints only go to the insurer's address read from its own letter, IRDAI, or the Ombudsman offices. The demo insurer is never emailed.",
              "90 automated tests, plus a live end-to-end test kit: 6 claim files, 6 out of 6 verdicts as expected.",
            ].map((t) => (
              <li key={t}>
                <Ic d={P.shield} />
                <div className="muted">{t}</div>
              </li>
            ))}
          </ul>
          <p className="small muted ab-links">
            More detail: the README on{" "}
            <a href="https://github.com/roshan-ds-tech/claimback" target="_blank" rel="noopener noreferrer">
              GitHub
            </a>
            , a machine-readable summary at <a href="/llms.txt">/llms.txt</a>, and live system health at <a href="/api/health">/api/health</a>.
          </p>
        </Sec>
      </article>
    </div>
  );
}
