/** Shared by the live checks: the site under test, and an anonymous visitor's session cookie. */
import { config } from "dotenv";
import { createClient, type Session } from "@supabase/supabase-js";
import { requireEnv } from "@/lib/infra/env";

config({ path: ".env.local", quiet: true }); // before anything below reads the environment

export const BASE = (process.env.BASE_URL ?? "https://claimback-plum.vercel.app").replace(/\/$/, "");
export const SB_URL = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
export const ANON = requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY");

/** @supabase/ssr stores the session in cookies of at most this many characters each. */
const COOKIE_CHUNK = 3180;

/** The same cookie @supabase/ssr writes in the browser: "base64-" + base64url(session JSON), chunked if long. */
export function authCookie(session: object): string {
  const key = `sb-${new URL(SB_URL).hostname.split(".")[0]}-auth-token`;
  const value = "base64-" + Buffer.from(JSON.stringify(session)).toString("base64url");
  if (value.length <= COOKIE_CHUNK) return `${key}=${value}`;
  const parts: string[] = [];
  for (let i = 0; i * COOKIE_CHUNK < value.length; i++)
    parts.push(`${key}.${i}=${value.slice(i * COOKIE_CHUNK, (i + 1) * COOKIE_CHUNK)}`);
  return parts.join("; ");
}

/** A fresh anonymous visitor, as the browser would be. */
export async function anonymousSession(): Promise<Session> {
  const sb = createClient(SB_URL, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.auth.signInAnonymously();
  if (error || !data.session) throw new Error(`anon sign-in: ${error?.message}`);
  return data.session;
}
