import { getDict } from "@/lib/i18n/server";
import { Ic, P } from "@/components/ui/Icons";
import { Sec } from "./Sec";

/** Architecture, for technical reviewers. */
export async function ArchitectureSection() {
  const { d } = await getDict();
  const t = d.pageCopy;
  const { RULES, STACK } = d.aboutContent;

  return (
    <Sec id="ab-tech" kicker={t.forTechnicalReviewers} title={t.architecture}>
      <ol className="ab-pipe">
        <li>
          <b>{t.upload}</b> {t.theBrowserUploadsFilesStraightToPrivate}{" "}
        </li>
        <li>
          <b>{t.readAI}</b> {t.geminiExtractsFactsAndExactQuotesAs}{" "}
        </li>
        <li>
          <b>{t.decideNoAI}</b> {t.aKNearestNeighbourClassifierOnGte}{" "}
        </li>
        <li>
          <b>{t.writeAI}</b> {t.geminiExplainsTheEngineSFindingsAnd}{" "}
        </li>
        <li>
          <b>{t.act}</b> {t.theComplaintIsEmailedFromThePortal}{" "}
        </li>
        <li>
          <b>{t.ask}</b> {t.questionsAreAnsweredOnlyFromTheCase}{" "}
        </li>
      </ol>

      <h3 className="h4 ab-sub">{t.theRulesEngine}</h3>
      <div className="ab-table-wrap">
        <table className="ab-table">
          <thead>
            <tr>
              <th scope="col">{t.rule}</th>
              <th scope="col">{t.name}</th>
              <th scope="col">{t.whatItChecks}</th>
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

      <h3 className="h4 ab-sub">{t.technology}</h3>
      <dl className="ab-stack">
        {STACK.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      <h3 className="h4 ab-sub">{t.reliabilitySafetyAndPrivacy}</h3>
      <ul className="ab-feats">
        {[
          t.circuitBreakersOnGeminiEmbeddingsAndEmail,
          t.rateLimitsPerIPAPIGatewayAnd,
          t.rowLevelSecurityOnEveryTableAnonymous,
          t.complaintsOnlyGoToTheInsurerS,
          t.testCoverageSummary,
        ].map((t) => (
          <li key={t}>
            <Ic d={P.shield} />
            <div className="muted">{t}</div>
          </li>
        ))}
      </ul>
      <p className="small muted ab-links">
        {" "}
        {t.moreDetailTheREADMEOn}{" "}
        <a href="https://github.com/roshan-ds-tech/claimback" target="_blank" rel="noopener noreferrer">
          {t.github}{" "}
        </a>{" "}
        {t.aMachineReadableSummaryAt} <a href="/llms.txt">{t.llmsTxt}</a>
        {t.andLiveSystemHealthAt} <a href="/api/health">{t.apiHealth}</a>.
      </p>
    </Sec>
  );
}
