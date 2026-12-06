import type { NextRequest } from "next/server";
import { err } from "@/lib/infra/api";
import { icsFor } from "@/lib/appeal/ics";
import { LINKS } from "@/lib/content/links";
import { loadCase } from "@/lib/view/load-case";
import { plan } from "@/lib/engine/deadlines";

/** A calendar reminder for the next deadline. */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/cases/[id]/calendar.ics">) {
  const { id } = await ctx.params;
  const v = await loadCase(id, "en");
  if (!v) return err(404, "not_found");
  const p = plan({ rejectionDate: v.rejection_date, events: v.events, disputed: v.disputed_amount });
  const date = p.next.date ?? p.consumerFileBy;
  if (!date) return err(409, "no_deadline");
  const title =
    p.next.kind === "company_reply"
      ? `ClaimBack: ${v.insurer ?? "insurer"} should reply (claim ${v.claim_number ?? ""})`
      : `ClaimBack: next complaint deadline (claim ${v.claim_number ?? ""})`;
  const ics = icsFor({
    uid: `${id}-${date}`,
    date,
    title,
    description: `If there is no reply or the answer is still no, complain on IRDAI Bima Bharosa (${LINKS.bimaBharosa.href}, call 155255). Ombudsman: ${LINKS.ombudsman.href}.`,
    url: `${req.nextUrl.origin}/case/${id}`,
  });
  return new Response(ics, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition": `attachment; filename="claimback-deadline.ics"`,
    },
  });
}
