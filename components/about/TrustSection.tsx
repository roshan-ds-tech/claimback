import { getDict } from "@/lib/i18n/server";
import { Sec } from "./Sec";

/** Why the answer can be trusted: the rules decide, not the AI. */
export async function TrustSection() {
  const { d } = await getDict();
  const t = d.pageCopy;

  return (
    <Sec id="ab-trust" title={t.whyTheAnswerCanBeTrusted}>
      <p className="ab-trust">
        <b>{t.aiReadsAndWritesRulesDecide}</b> {t.geminiTurnsTheDocumentsIntoTextAnd}{" "}
      </p>
    </Sec>
  );
}
