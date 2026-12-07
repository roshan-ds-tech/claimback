"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;
let establishing: Promise<string | null> | null = null;

export function supabaseBrowser(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  client ??= createBrowserClient(url, key);
  return client;
}

/** Every visitor gets an anonymous session, so cases are saved to this device with no sign-up. */
export async function ensureAnonSession(): Promise<string | null> {
  if (establishing) return establishing;
  establishing = startSession();
  try {
    return await establishing;
  } finally {
    establishing = null;
  }
}

async function startSession(): Promise<string | null> {
  const sb = supabaseBrowser();
  if (!sb) return null;
  const { data, error: sessionError } = await sb.auth.getSession();
  if (sessionError) return null;
  if (data.session) return data.session.user.id;
  const { data: signed, error } = await sb.auth.signInAnonymously();
  if (error) return null;
  return signed.user?.id ?? null;
}
