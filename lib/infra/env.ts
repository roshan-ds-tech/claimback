import { z } from "zod";
import { log } from "./log";

const optionalText = z.string().min(1).optional();

/**
 * Server settings, validated in one place. Missing optional pieces switch features off instead of crashing.
 * Server code reads settings through env(). Two kinds of read stay direct: NEXT_PUBLIC_* values in browser code
 * (Next.js inlines them at build time only when written as process.env.NAME) and NODE_ENV checks.
 */
const Env = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional(),
  GEMINI_API_KEY: z.string().min(10).optional(),
  GEMINI_MODEL: z.string().min(3).optional(),
  CRON_SECRET: z.string().min(16).optional(),
  EMBED_MODE: z.enum(["edge", "local"]).optional(),
  ADMIN_PASSWORD: optionalText,
  RESEND_API_KEY: optionalText,
  COMPLAINT_FROM: optionalText,
  SMTP_USER: optionalText,
  SMTP_PASS: optionalText,
  SMTP_HOST: optionalText,
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  NEXT_PUBLIC_SITE_URL: z.string().url().optional(),
  NEXT_PUBLIC_TELEMETRY: optionalText,
  VERCEL: optionalText,
  VERCEL_URL: optionalText,
  VERCEL_REGION: optionalText,
  VERCEL_PROJECT_PRODUCTION_URL: optionalText,
  PORT: z.coerce.number().int().positive().optional(),
});

export type ServerEnv = z.infer<typeof Env>;
const KEYS = Object.keys(Env.shape) as (keyof ServerEnv)[];

// Parsed once per distinct set of values (so tests that change a setting see the change).
let cachedKey = "";
let cached: ServerEnv | null = null;
export function env(): ServerEnv {
  const key = KEYS.map((k) => process.env[k] ?? "").join("\u0000");
  if (cached && key === cachedKey) return cached;
  const present = Object.fromEntries(
    KEYS.map((k) => [k, process.env[k]]).filter(([, v]) => v !== undefined && v !== ""),
  );
  const parsed = Env.safeParse(present);
  if (parsed.success) cached = parsed.data;
  else {
    // A malformed setting is ignored on its own (its feature switches off); the others still work.
    const bad = [...new Set(parsed.error.issues.map((i) => String(i.path[0])))];
    log.error("invalid env", { vars: bad.join(", ") }); // names only, never values
    const valid = Object.fromEntries(Object.entries(present).filter(([k]) => !bad.includes(k)));
    cached = Env.safeParse(valid).data ?? {};
  }
  cachedKey = key;
  return cached;
}

export function features() {
  const e = env();
  return {
    supabase: Boolean(e.NEXT_PUBLIC_SUPABASE_URL && e.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    serverDb: Boolean(e.NEXT_PUBLIC_SUPABASE_URL && e.SUPABASE_SERVICE_ROLE_KEY),
    gemini: Boolean(e.GEMINI_API_KEY),
    cron: Boolean(e.CRON_SECRET),
  };
}

/** Bump when the rules or pipeline change, so stored results say which engine produced them. */
export const ENGINE_VERSION = "2026.12.05-1";

/** A setting the caller has already checked is present (e.g. via features() or mailEnabled()). Throws if it isn't. */
export function requireEnv(name: keyof ServerEnv): string {
  const value = env()[name];
  if (value === undefined || value === "") throw new Error(`${name} is not set`);
  return String(value);
}
