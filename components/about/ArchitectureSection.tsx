import { Ic, P } from "@/components/ui/Icons";
import { RULES, STACK } from "@/lib/content/about";
import { Sec } from "./Sec";

/** Architecture, for technical reviewers. */
export function ArchitectureSection() {
  return (
    <Sec id="ab-tech" kicker="For technical reviewers" title="Architecture">
      <ol className="ab-pipe">
        <li>
          <b>Upload.</b> The browser uploads files straight to private Supabase Storage with signed URLs. Files are
          typed by their first bytes, and deleted as soon as reading ends.
        </li>
        <li>
          <b>Read (AI).</b> Gemini extracts facts and exact quotes as JSON, against a schema, validated with zod.
          Personal numbers are masked before anything is saved.
        </li>
        <li>
          <b>Decide (no AI).</b> A k-nearest-neighbour classifier on gte-small embeddings (pgvector, 90 labelled
          examples) names the rejection reason. A pgvector search finds the matching policy clauses. Rules R1–R8 produce
          findings and the verdict; D1–D2 compute deadlines and the next office.
        </li>
        <li>
          <b>Write (AI).</b> Gemini explains the engine’s findings and drafts the letter in the chosen language. If
          Gemini is unavailable, templates take over; the verdict never depends on it.
        </li>
        <li>
          <b>Act.</b> The complaint is emailed from the portal to fixed official addresses only. A pre-filled Ombudsman
          form is attached. Events drive the deadline tracker, and a daily job sends escalation reminders.
        </li>
        <li>
          <b>Ask.</b> Questions are answered only from the case’s documents. Every quote the AI cites is checked word
          for word against its source, and unmatched quotes are dropped.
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
          "157 unit and 136 browser tests, plus a live end-to-end test kit: 6 claim files, 6 out of 6 verdicts as expected.",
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
        , a machine-readable summary at <a href="/llms.txt">/llms.txt</a>, and live system health at{" "}
        <a href="/api/health">/api/health</a>.
      </p>
    </Sec>
  );
}
