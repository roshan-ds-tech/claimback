import type { SupabaseClient } from "@supabase/supabase-js";

/** Request a verified email identity without replacing the anonymous owner of this device's cases. */
export async function requestCaseEmail(
  sb: SupabaseClient,
  address: string,
  redirectTo: string,
  mode: "link" | "open",
): Promise<void> {
  const email = address.trim().toLowerCase();
  if (mode === "link") {
    const { data: session, error: sessionError } = await sb.auth.getSession();
    if (sessionError) throw sessionError;
    if (!session.session) {
      const { error } = await sb.auth.signInAnonymously();
      if (error) throw error;
    }
    const { data, error } = await sb.auth.updateUser({ email }, { emailRedirectTo: redirectTo });
    if (error) throw error;
    const user = data.user;
    if (user?.new_email === email && user.email_change_sent_at) return;
    // Existing verified accounts, including accounts linked while autoconfirm was enabled,
    // need a sign-in email rather than an email-change request that can silently do nothing.
    if (!user?.email_confirmed_at || user.is_anonymous || user.email !== email) {
      throw new Error("email confirmation was not requested");
    }
  }
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: redirectTo, shouldCreateUser: false },
  });
  if (error) throw error;
}
