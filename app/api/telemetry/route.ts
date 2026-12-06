import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { readJson } from "@/lib/infra/api";
import { features } from "@/lib/infra/env";
import { log } from "@/lib/infra/log";
import { maskText } from "@/lib/infra/mask";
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
/** Error messages are cut to this length before they are stored. */
const MAX_MESSAGE_CHARS = 300;
const Body = z.object({ events: z.array(Event).min(1).max(20) });

/** Pages are reported by route shape: real case ids are replaced, so nothing links back to a person. */
const cleanPage = (p: string) =>
  p
    .split("?")[0]
    .replace(/\/case\/[0-9a-f-]{36}/i, "/case/:id")
    .slice(0, 120);

export async function POST(req: NextRequest) {
  if (!features().serverDb) return new NextResponse(null, { status: 204 });
  const body = await readJson(req, Body);
  if ("res" in body) return body.res;
  const rows = body.data.events.map((e) => ({
    kind: e.kind,
    name: e.name,
    value: e.value ?? null,
    rating: e.rating ?? null,
    page: cleanPage(e.page),
    message: e.message ? maskText(e.message).slice(0, MAX_MESSAGE_CHARS) : null, // masking also hides emails
    device: e.device ?? null,
  }));
  const saved = await supabaseAdmin().from("telemetry").insert(rows);
  if (saved.error) log.warn("telemetry not saved", { reason: saved.error.message }); // monitoring never blocks a page
  return new NextResponse(null, { status: 204, headers: { "cache-control": "no-store" } });
}
