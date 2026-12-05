import { ResultLoading } from "@/components/result/States";
import { getDict } from "@/lib/i18n/server";

export default async function Loading() {
  const { d } = await getDict();
  return (
    <div className="plain-cards">
      <ResultLoading d={d} />
    </div>
  );
}
