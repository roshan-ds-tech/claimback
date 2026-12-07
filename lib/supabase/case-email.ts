import type { SupabaseClient } from "@supabase/supabase-js";

/** Verification is the only way to enter an email account; never auto-link an unverified address. */
export async function requestCaseEmail(
  sb: SupabaseClient,
  address: string,
  redirectTo: string,
  mode: "link" | "open",
): Promise<void> {
  const { error } = await sb.auth.signInWithOtp({
    email: address.trim().toLowerCase(),
    options: { emailRedirectTo: redirectTo, shouldCreateUser: mode === "link" },
  });
  if (error) throw error;
}
