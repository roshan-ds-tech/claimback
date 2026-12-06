import { createClient } from "@supabase/supabase-js";
import { env } from "@/lib/infra/env";
import type { Database } from "./database.types";

/** Service-role client. Server only: never import this from a client component. */
export function supabaseAdmin() {
  const url = env().NEXT_PUBLIC_SUPABASE_URL;
  const key = env().SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase service env is missing");
  return createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
