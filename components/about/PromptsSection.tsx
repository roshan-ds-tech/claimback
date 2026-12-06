import { getDict } from "@/lib/i18n/server";
import { Ic, P } from "@/components/ui/Icons";
import { Sec } from "./Sec";

/** Prompt engineering: the three Gemini prompts, with their guardrails and fallbacks. */
export async function PromptsSection() {
  const { d } = await getDict();
  const t = d.pageCopy;
  const { PROMPTS } = d.aboutContent;

  return (
    <Sec id="ab-prompts" kicker={t.promptEngineering} title={t.howWePromptGemini}>
      <p className="muted ab-lead"> {t.threePromptsEachWithOneNarrowJob} </p>
      <div className="ab-prompts">
        {PROMPTS.map((pr) => (
          <article key={pr.name} className="ab-prompt">
            <header>
              <span className="mono ab-pn">{pr.name}</span>
              <span className="ab-pjob">{pr.job}</span>
            </header>
            <pre className="ab-pq" tabIndex={0} lang="en">
              {pr.excerpt}
            </pre>
            <dl>
              <div>
                <dt>{t.output}</dt>
                <dd>{pr.output}</dd>
              </div>
              <div>
                <dt>{t.guardrail}</dt>
                <dd>{pr.guard}</dd>
              </div>
              <div>
                <dt>{t.ifItFails}</dt>
                <dd>{pr.fallback}</dd>
              </div>
            </dl>
          </article>
        ))}
      </div>
      <ul className="ab-feats">
        {[
          t.temperature0ForReadingAndAnsweringMinimal,
          t.jsonSchemaInTheRequestResponseJsonSchemaPlus,
          t.quotesAreCopiedNeverParaphrasedThenMatched,
          t.theWritingPromptReceivesOnlyTheEngine,
          t.modelDiscoveryAndFallbackAcrossGeminiFlash,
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
