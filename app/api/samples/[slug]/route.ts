import { NextResponse, type NextRequest } from "next/server";
import { err } from "@/lib/infra/api";
import { namedCache } from "@/lib/infra/cache";
import { ENGINE_VERSION } from "@/lib/infra/env";
import { isLang } from "@/lib/i18n/dict";
import { getSample, sampleView } from "@/lib/fixtures/samples";

/** Sample views only change when the engine changes, so they are computed once per instance and language. */
const views = namedCache<{ body: string; etag: string }>("sample-views", 32, 24 * 60 * 60_000);

/**
 * A demo case, pre-computed by our engine. No AI call, so it loads instantly.
 * Three cache layers: this instance's memory, the CDN (s-maxage + stale-while-revalidate), and the
 * browser (ETag → 304 Not Modified, no body sent).
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/api/samples/[slug]">) {
  const { slug } = await ctx.params;
  const s = getSample(slug);
  if (!s) return err(404, "not_found");
  const q = req.nextUrl.searchParams.get("lang");
  const lang = isLang(q) ? q : "en";
  const v = await views.getOrLoad(`${slug}:${lang}`, async () => ({
    body: JSON.stringify(sampleView(s, lang)),
    etag: `"${ENGINE_VERSION}-${slug}-${lang}"`,
  }));
  const headers = {
    etag: v.etag,
    "cache-control": "public, max-age=300, s-maxage=86400, stale-while-revalidate=604800",
    vary: "accept-encoding",
  };
  if (req.headers.get("if-none-match") === v.etag) return new NextResponse(null, { status: 304, headers });
  return new NextResponse(v.body, { headers: { ...headers, "content-type": "application/json; charset=utf-8" } });
}
