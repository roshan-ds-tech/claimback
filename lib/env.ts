import { z } from "zod";

/** Server environment, validated once. Missing optional pieces switch features off instead of crashing. */
const Env = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url().optional(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20).optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional(),
  GEMINI_API_KEY: z.string().min(10).optional(),
  GEMINI_MODEL: z.string().min(3).optional(),
  CRON_SECRET: z.string().min(16).optional(),
  EMBED_MODE: z.enum(["edge", "local"]).optional(),
});

export type ServerEnv = z.infer<typeof Env>;

let cached: ServerEnv | null = null;
export function env(): ServerEnv {
  if (cached) return cached;
  const clean = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== "")) as Record<string, string>;
  const parsed = Env.safeParse(clean);
  if (!parsed.success) {
    // Report the names only, never the values.
    const bad = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    console.error(JSON.stringify({ level: "error", msg: "invalid env", vars: bad }));
    cached = Env.partial().parse({});
  } else cached = parsed.data;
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
