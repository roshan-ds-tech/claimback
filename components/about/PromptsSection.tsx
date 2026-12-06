import { Ic, P } from "@/components/ui/Icons";
import { PROMPTS } from "@/lib/content/about";
import { Sec } from "./Sec";

/** Prompt engineering: the three Gemini prompts, with their guardrails and fallbacks. */
export function PromptsSection() {
  return (
    <Sec id="ab-prompts" kicker="Prompt engineering" title="How we prompt Gemini">
      <p className="muted ab-lead">
        Three prompts, each with one narrow job, a strict output schema and a check on the result. The model is never
        asked to decide whether a rejection is fair.
      </p>
      <div className="ab-prompts">
        {PROMPTS.map((pr) => (
          <article key={pr.name} className="ab-prompt">
            <header>
              <span className="mono ab-pn">{pr.name}</span>
              <span className="ab-pjob">{pr.job}</span>
            </header>
            <pre className="ab-pq" tabIndex={0}>
              {pr.excerpt}
            </pre>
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
  );
}
