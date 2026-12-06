import { NextResponse, type NextRequest } from "next/server";
import { authorize, err } from "@/lib/infra/api";
import { getLang } from "@/lib/i18n/server";
import { loadCase } from "@/lib/view/load-case";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** The case with its findings and current letter (RLS: only the owner, or a sample). */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/cases/[id]">) {
  const { id } = await ctx.params;
  const view = await loadCase(id, await getLang());
  if (!view) return err(404, "not_found");
  return NextResponse.json(view, { headers: { "cache-control": "no-store" } });
}

/** "Delete this case": removes the case, its findings, letters, events, clause rows and any leftover files. */
export async function DELETE(req: NextRequest, ctx: RouteContext<"/api/cases/[id]">) {
  const { id } = await ctx.params;
  const g = await authorize(req, { caseId: id });
  if ("res" in g) return g.res;
  const sb = supabaseAdmin();
  const { data: files } = await sb.storage.from("uploads").list(id);
  if (files?.length) await sb.storage.from("uploads").remove(files.map((f) => `${id}/${f.name}`));
  const { error } = await sb.from("cases").delete().eq("id", id);
  if (error) return err(500, "delete_failed");
  return NextResponse.json({ ok: true });
}
