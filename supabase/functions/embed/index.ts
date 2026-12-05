// Supabase Edge Function: embed text with gte-small (384 dims), using Supabase's built-in AI runtime.
// Deploy: npx supabase functions deploy embed --project-ref <ref>
// Body: { "texts": ["...", "..."] } → { "embeddings": number[][] }
/// <reference types="https://esm.sh/@supabase/functions-js/src/edge-runtime.d.ts" />

// @ts-expect-error Supabase global is provided by the edge runtime
const session = new Supabase.ai.Session("gte-small");

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  try {
    const { texts } = (await req.json()) as { texts: string[] };
    if (!Array.isArray(texts) || texts.length === 0 || texts.length > 64) {
      return Response.json({ error: "Send 1 to 64 texts." }, { status: 400 });
    }
    const embeddings: number[][] = [];
    for (const t of texts) {
      const e = await session.run(String(t).slice(0, 2000), { mean_pool: true, normalize: true });
      embeddings.push(Array.from(e as number[]));
    }
    return Response.json({ embeddings, model: "gte-small" });
  } catch (e) {
    return Response.json({ error: String(e) }, { status: 500 });
  }
});
