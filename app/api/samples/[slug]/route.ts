import { NextResponse, type NextRequest } from "next/server";
import { err } from "@/lib/api";
import { isLang } from "@/lib/i18n/dict";
import { getSample, sampleView } from "@/lib/samples";

/** A demo case, pre-computed by our engine. No AI call, so it loads instantly. */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/samples/[slug]">) {
  const { slug } = await ctx.params;
  const s = getSample(slug);
  if (!s) return err(404, "not_found");
  const lang = req.nextUrl.searchParams.get("lang");
  return NextResponse.json(sampleView(s, isLang(lang) ? lang : "en"), { headers: { "cache-control": "public, max-age=300" } });
}
