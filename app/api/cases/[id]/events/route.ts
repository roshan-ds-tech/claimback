import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { plan } from "@/lib/engine/deadlines";
import { authorize, err, readJson } from "@/lib/infra/api";
import { EventTypeZ, PastDateZ } from "@/lib/schemas";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { toCaseEvents } from "@/lib/types";

const Body = z.object({ type: EventTypeZ, happened_on: PastDateZ });

/** "I sent it" / "they replied". Returns all events and the next deadline, computed by our rules (D1, D2). */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/cases/[id]/events">) {
  const { id } = await ctx.params;
  const auth = await authorize(req, { caseId: id });
  if ("res" in auth) return auth.res;
  const body = await readJson(req, Body);
  if ("res" in body) return body.res;

  const sb = supabaseAdmin();
  const { error } = await sb.from("case_events").insert({ case_id: id, ...body.data });
  if (error) return err(500, "save_failed");
  const [{ data: events }, { data: c }] = await Promise.all([
    sb.from("case_events").select("type, happened_on").eq("case_id", id).order("happened_on"),
    sb.from("cases").select("rejection_date, disputed_amount").eq("id", id).single(),
  ]);
  const evs = toCaseEvents(events);
  return NextResponse.json({
    events: evs,
    plan: plan({ rejectionDate: c?.rejection_date ?? null, events: evs, disputed: c?.disputed_amount ?? null }),
  });
}
