import type { NextRequest } from "next/server";
import { z } from "zod";
import { sentToCompanyOn } from "@/lib/appeal/letters";
import { ombudsmanFormPdf } from "@/lib/appeal/ombudsman-form";
import { err, readJson, sameOrigin } from "@/lib/infra/api";
import { EmailZ, NameZ, OfficeIdZ, PostalAddressZ } from "@/lib/schemas";
import { loadCase } from "@/lib/view/load-case";

const Body = z.object({
  name: NameZ,
  email: EmailZ,
  phone: z.string().trim().max(20).nullish(),
  address: PostalAddressZ,
  office: OfficeIdZ.nullish(),
});

/** The pre-filled Ombudsman complaint form as a PDF, to preview or print. Built on the fly; nothing is stored. */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/cases/[id]/ombudsman-form">) {
  const { id } = await ctx.params;
  if (!sameOrigin(req)) return err(403, "cross_origin");
  const body = await readJson(req, Body);
  if ("res" in body) return body.res;
  const v = await loadCase(id, "en"); // RLS: only the owner (or a sample) loads
  if (!v) return err(404, "not_found");
  const pdf = await ombudsmanFormPdf(v, body.data, body.data.office ?? null, sentToCompanyOn(v.events));
  return new Response(Buffer.from(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": 'attachment; filename="ombudsman-complaint-form.pdf"',
      "cache-control": "no-store",
    },
  });
}
