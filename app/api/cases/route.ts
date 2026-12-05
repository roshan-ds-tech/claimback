import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { err, guard, withinIpLimit, withinRateLimit } from "@/lib/api";
import { features } from "@/lib/env";
import { supabaseAdmin } from "@/lib/supabase/admin";

const Body = z.object({
  language: z.enum(["en", "kn", "hi"]),
  claimed_amount: z.number().int().min(0).max(10_000_000_000).nullable().optional(),
  approved_amount: z.number().int().min(0).max(10_000_000_000).nullable().optional(),
  files: z
    .array(z.object({ kind: z.enum(["letter", "policy", "discharge", "bill"]), name: z.string().min(1).max(200), type: z.string().max(100), size: z.number().int().min(1).max(20 * 1024 * 1024) }))
    .min(1)
    .max(4)
    .refine((f) => f.some((x) => x.kind === "letter"), "letter required")
    .refine((f) => new Set(f.map((x) => x.kind)).size === f.length, "one file per slot"),
});

const ALLOWED = /^(application\/pdf|image\/(jpeg|png|webp|heic|heif))$/;

/** Creates an empty case and returns signed upload URLs (phone photos can be larger than Vercel's 4.5 MB body limit). */
export async function POST(req: NextRequest) {
  if (!features().serverDb) return err(503, "backend_off");
  const g = await guard(req);
  if ("res" in g) return g.res;
  if (!(await withinIpLimit(req, "ip_create")) || !(await withinRateLimit(g.user.id, "create"))) return err(429, "rate_limited");
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err(400, "invalid", { issues: parsed.error.issues.map((i) => i.message) });
  const { language, claimed_amount, approved_amount, files } = parsed.data;
  if (files.some((f) => !ALLOWED.test(f.type) && !/\.(pdf|jpe?g|png|webp|heic)$/i.test(f.name))) return err(415, "bad_type");

  const sb = supabaseAdmin();
  const { data: c, error } = await sb
    .from("cases")
    .insert({ owner: g.user.id, language, claimed_amount: claimed_amount ?? null, approved_amount: approved_amount ?? null, status: "new" })
    .select("id")
    .single();
  if (error || !c) return err(500, "create_failed");

  const uploads = [];
  for (const f of files) {
    const ext = (f.name.split(".").pop() ?? "pdf").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "pdf";
    const safe = f.name.replace(/\.[^.]+$/, "").replace(/[^\w.-]+/g, "-").slice(0, 60) || f.kind;
    const path = `${c.id}/${f.kind}__${safe}.${ext}`;
    const { data, error: e } = await sb.storage.from("uploads").createSignedUploadUrl(path);
    if (e || !data) return err(500, "upload_url_failed");
    uploads.push({ kind: f.kind, path, token: data.token, signedUrl: data.signedUrl });
  }
  return NextResponse.json({ id: c.id, uploads });
}
