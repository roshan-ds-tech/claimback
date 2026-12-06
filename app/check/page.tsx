import { getDict } from "@/lib/i18n/server";
import type { Metadata } from "next";
import { CheckFlow } from "@/components/check/CheckFlow";
import { hasSupabase } from "@/lib/supabase/server";
import { env } from "@/lib/infra/env";

/** Localized browser title for the active language. */
export async function generateMetadata(): Promise<Metadata> {
  const { d } = await getDict();
  return { title: d.pageCopy.metaCheck };
}

export default function CheckPage() {
  return (
    <div className="plain-cards">
      <CheckFlow enabled={hasSupabase() && Boolean(env().SUPABASE_SERVICE_ROLE_KEY)} />
    </div>
  );
}
