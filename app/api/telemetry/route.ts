import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { features } from "@/lib/env";
import { maskText } from "@/lib/mask";
import { supabaseAdmin } from "@/lib/supabase/admin";

/** Real-user monitoring sink: Web Vitals and browser errors. Anonymous, masked, no user id, no query strings. */
const Event = z.object({
  kind: z.enum(["vital", "error"]),
  name: z.string().min(1).max(40),
  value: z.number().finite().nullish(),
  rating: z.enum(["good", "needs-improvement", "poor"]).nullish(),
  page: z.string().max(200),
  message: z.string().max(500).nullish(),
  device: z.enum(["mobile", "desktop"]).nullish(),
});
const Body = z.object({ events: z.array(Event).min(1).max(20) });

/** Pages are reported by route shape: real case ids are replaced, so nothing links back to a person. */
const cleanPage = (p: string) => p.split("?")[0].replace(/\/case\/[0-9a-f-]{36}/i, "/case/:id").slice(0, 120);

export async function POST(req: NextRequest) {
  if (!features().serverDb) return new NextResponse(null, { status: 204 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return new NextResponse(null, { status: 400 });
  const rows = parsed.data.events.map((e) => ({
    kind: e.kind,
    name: e.name,
    value: e.value ?? null,
    rating: e.rating ?? null,
    page: cleanPage(e.page),
    message: e.message ? maskText(e.message).replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[email]").slice(0, 300) : null,
    device: e.device ?? null,
  }));
  await supabaseAdmin().from("telemetry").insert(rows);
  return new NextResponse(null, { status: 204, headers: { "cache-control": "no-store" } });
}
