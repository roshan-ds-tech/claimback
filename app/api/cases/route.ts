import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authorize, err, readJson } from "@/lib/infra/api";
import { features } from "@/lib/infra/env";
import { DocKindZ, LangZ } from "@/lib/schemas";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { DocKind } from "@/lib/types";
import { isUploadType, MAX_UPLOAD_BYTES } from "@/lib/uploads";

const MAX_RUPEES = 10_000_000_000;
const Rupees = z.number().int().min(0).max(MAX_RUPEES).nullable().optional();
const FileZ = z.object({
  kind: DocKindZ,
  name: z.string().min(1).max(200),
  type: z.string().max(100),
  size: z.number().int().min(1).max(MAX_UPLOAD_BYTES),
});
const Body = z.object({
  language: LangZ,
  claimed_amount: Rupees,
  approved_amount: Rupees,
  files: z
    .array(FileZ)
    .min(1)
    .max(4)
    .refine((f) => f.some((x) => x.kind === "letter"), "letter required")
    .refine((f) => new Set(f.map((x) => x.kind)).size === f.length, "one file per slot"),
});

/** `<case>/<kind>__<safe name>.<ext>`: the kind leads, so the pipeline knows each file without a lookup. */
function uploadPath(caseId: string, f: { kind: DocKind; name: string }) {
  const ext =
    (f.name.split(".").pop() ?? "pdf")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 5) || "pdf";
  const safe =
    f.name
      .replace(/\.[^.]+$/, "")
      .replace(/[^\w.-]+/g, "-")
      .slice(0, 60) || f.kind;
  return `${caseId}/${f.kind}__${safe}.${ext}`;
}

/** Creates an empty case and returns signed upload URLs (phone photos can be larger than Vercel's 4.5 MB body limit). */
export async function POST(req: NextRequest) {
  if (!features().serverDb) return err(503, "backend_off");
  const auth = await authorize(req, { ip: "ip_create", user: "create" });
  if ("res" in auth) return auth.res;
  const body = await readJson(req, Body);
  if ("res" in body) return body.res;
  const { language, claimed_amount, approved_amount, files } = body.data;
  if (!files.every(isUploadType)) return err(415, "bad_type");

  const sb = supabaseAdmin();
  const { data: c, error } = await sb
    .from("cases")
    .insert({
      owner: auth.user.id,
      language,
      claimed_amount: claimed_amount ?? null,
      approved_amount: approved_amount ?? null,
      status: "new",
    })
    .select("id")
    .single();
  if (error || !c) return err(500, "create_failed");

  const uploads = [];
  for (const f of files) {
    const path = uploadPath(c.id, f);
    const { data, error: e } = await sb.storage.from("uploads").createSignedUploadUrl(path);
    if (e || !data) return err(500, "upload_url_failed");
    uploads.push({ kind: f.kind, path, token: data.token, signedUrl: data.signedUrl });
  }
  return NextResponse.json({ id: c.id, uploads });
}
