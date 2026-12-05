import type { Metadata } from "next";
import { Poller } from "@/components/result/Poller";
import { ResultView } from "@/components/result/ResultView";
import { ResultLoading, ResultNotFound } from "@/components/result/States";
import { getDict } from "@/lib/i18n/server";
import { loadCase } from "@/lib/load-case";

export const metadata: Metadata = { title: "Your insurance claim result", robots: { index: false } };

export default async function CasePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { lang, d } = await getDict();
  const view = await loadCase(id, lang);
  if (!view || view.status === "error") return <div className="plain-cards"><ResultNotFound d={d} /></div>;
  if (view.status !== "done")
    return (
      <div className="plain-cards">
        <Poller id={view.id} />
        <ResultLoading d={d} />
      </div>
    );
  return (
    <div className="plain-cards">
      <ResultView key={`${view.id}-${lang}`} initial={view} />
    </div>
  );
}
