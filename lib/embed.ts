/**
 * Our embedding model: gte-small (384 dims, mean-pooled, normalised).
 * 1st choice: the Supabase Edge Function `embed` (Supabase.ai.Session('gte-small')).
 * Fallback: @huggingface/transformers running Xenova/gte-small in this Node process.
 * The same model is used for the stored examples and for every query.
 */
export const EMBED_DIMS = 384;

type Extractor = (texts: string[], opts: { pooling: "mean"; normalize: boolean }) => Promise<{ tolist(): number[][] }>;
let local: Promise<Extractor> | null = null;

async function viaEdge(texts: string[]): Promise<number[][]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase env missing");
  const res = await fetch(`${url}/functions/v1/embed`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}`, apikey: key },
    body: JSON.stringify({ texts }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`embed function ${res.status}`);
  const json = (await res.json()) as { embeddings: number[][] };
  if (!json.embeddings?.length || json.embeddings[0].length !== EMBED_DIMS) throw new Error("bad embedding");
  return json.embeddings;
}

async function viaLocal(texts: string[]): Promise<number[][]> {
  if (!local) {
    local = (async () => {
      const { pipeline, env } = await import("@huggingface/transformers");
      env.cacheDir = process.env.VERCEL ? "/tmp/transformers" : "./.cache/transformers";
      return (await pipeline("feature-extraction", "Xenova/gte-small", { dtype: "q8" })) as unknown as Extractor;
    })();
    local.catch(() => (local = null));
  }
  const ex = await local;
  const out = await ex(texts, { pooling: "mean", normalize: true });
  return out.tolist();
}

let edgeDown = false;

export async function embed(texts: string[]): Promise<number[][]> {
  const clean = texts.map((t) => t.replace(/\s+/g, " ").trim().slice(0, 2000));
  if (!edgeDown && process.env.EMBED_MODE !== "local") {
    try {
      return await viaEdge(clean);
    } catch {
      edgeDown = true; // don't keep paying the timeout in this instance
    }
  }
  return viaLocal(clean);
}

/** pgvector literal. */
export function toVector(v: number[]): string {
  return `[${v.map((x) => x.toFixed(6)).join(",")}]`;
}
