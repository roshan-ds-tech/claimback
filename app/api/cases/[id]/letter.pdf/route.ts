import type { NextRequest } from "next/server";
import { z } from "zod";
import { err, sameOrigin } from "@/lib/api";
import { loadCase } from "@/lib/load-case";
import { letterPdf } from "@/lib/pdf";

const pdfResponse = (bytes: Uint8Array, name: string) =>
  new Response(Buffer.from(bytes), { headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${name}"` } });

/** The saved letter as a PDF. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/cases/[id]/letter.pdf">) {
  const { id } = await ctx.params;
  const v = await loadCase(id, "en");
  if (!v?.letter) return err(404, "not_found");
  return pdfResponse(await letterPdf(v.letter.body), "claimback-letter.pdf");
}

/** The letter as the user edited it. Only builds a PDF; nothing is stored. */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/cases/[id]/letter.pdf">) {
  const { id } = await ctx.params;
  if (!sameOrigin(req)) return err(403, "cross_origin");
  const parsed = z.object({ body: z.string().min(1).max(20_000) }).safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err(400, "invalid");
  if (!(await loadCase(id, "en"))) return err(404, "not_found");
  return pdfResponse(await letterPdf(parsed.data.body), "claimback-letter.pdf");
}
