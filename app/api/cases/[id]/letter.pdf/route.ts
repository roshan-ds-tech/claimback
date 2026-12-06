import type { NextRequest } from "next/server";
import { z } from "zod";
import { letterPdf } from "@/lib/appeal/pdf";
import { err, readJson, sameOrigin } from "@/lib/infra/api";
import { loadCase } from "@/lib/view/load-case";

const FILE_NAME = "claimback-letter.pdf";
const Body = z.object({ body: z.string().min(1).max(20_000) });

const pdfResponse = (bytes: Uint8Array) =>
  new Response(Buffer.from(bytes), {
    headers: { "content-type": "application/pdf", "content-disposition": `attachment; filename="${FILE_NAME}"` },
  });

/** The saved letter as a PDF. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/cases/[id]/letter.pdf">) {
  const { id } = await ctx.params;
  const v = await loadCase(id, "en");
  if (!v?.letter) return err(404, "not_found");
  return pdfResponse(await letterPdf(v.letter.body));
}

/** The letter as the user edited it. Only builds a PDF; nothing is stored. */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/cases/[id]/letter.pdf">) {
  const { id } = await ctx.params;
  if (!sameOrigin(req)) return err(403, "cross_origin");
  const body = await readJson(req, Body);
  if ("res" in body) return body.res;
  if (!(await loadCase(id, "en"))) return err(404, "not_found");
  return pdfResponse(await letterPdf(body.data.body));
}
