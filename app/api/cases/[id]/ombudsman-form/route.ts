import type { NextRequest } from "next/server";
import { z } from "zod";
import { err, sameOrigin } from "@/lib/api";
import { validEmail } from "@/lib/complaints";
import { loadCase } from "@/lib/load-case";
import { ombudsmanFormPdf } from "@/lib/ombudsman-form";

const Body = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().max(200).refine(validEmail, "email"),
  phone: z.string().trim().max(20).nullish(),
  address: z.string().trim().min(10).max(400),
  office: z.string().max(40).nullish(),
});

/** The pre-filled Ombudsman complaint form as a PDF, to preview or print. Built on the fly; nothing is stored. */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/cases/[id]/ombudsman-form">) {
  const { id } = await ctx.params;
  if (!sameOrigin(req)) return err(403, "cross_origin");
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err(400, "invalid");
  const v = await loadCase(id, "en"); // RLS: only the owner (or a sample) loads
  if (!v) return err(404, "not_found");
  const sent = v.events.find((e) => e.type === "sent_to_company")?.happened_on ?? null;
  const pdf = await ombudsmanFormPdf(v, parsed.data, parsed.data.office ?? null, sent);
  return new Response(Buffer.from(pdf), { headers: { "content-type": "application/pdf", "content-disposition": 'attachment; filename="ombudsman-complaint-form.pdf"', "cache-control": "no-store" } });
}
