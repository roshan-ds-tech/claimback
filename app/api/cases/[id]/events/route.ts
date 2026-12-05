import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { err, guard } from "@/lib/api";
import { plan } from "@/lib/rules";
import { supabaseAdmin } from "@/lib/supabase/admin";
import type { CaseEvent } from "@/lib/types";

const Body = z.object({
  type: z.enum(["sent_to_company", "reply_received", "sent_to_irdai", "sent_to_ombudsman"]),
  happened_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((d) => !Number.isNaN(Date.parse(d)) && Date.parse(d) <= Date.now() + 86_400_000, "date"),
});

/** "I sent it" / "they replied". Returns all events and the next deadline, computed by our rules (D1, D2). */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/cases/[id]/events">) {
  const { id } = await ctx.params;
  const g = await guard(req, id);
  if ("res" in g) return g.res;
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return err(400, "invalid");
  const sb = supabaseAdmin();
  const { error } = await sb.from("case_events").insert({ case_id: id, ...parsed.data });
  if (error) return err(500, "save_failed");
  const [{ data: events }, { data: c }] = await Promise.all([
    sb.from("case_events").select("type, happened_on").eq("case_id", id).order("happened_on"),
    sb.from("cases").select("rejection_date, disputed_amount").eq("id", id).single(),
  ]);
  const evs = (events ?? []) as CaseEvent[];
  return NextResponse.json({ events: evs, plan: plan({ rejectionDate: c?.rejection_date ?? null, events: evs, disputed: c?.disputed_amount ?? null }) });
}
