import type { Metadata } from "next";
import { CheckFlow } from "@/components/check/CheckFlow";
import { hasSupabase } from "@/lib/supabase/server";
import { env } from "@/lib/infra/env";

export const metadata: Metadata = { title: "Check my insurance claim" };

export default function CheckPage() {
  return (
    <div className="plain-cards">
      <CheckFlow enabled={hasSupabase() && Boolean(env().SUPABASE_SERVICE_ROLE_KEY)} />
    </div>
  );
}
