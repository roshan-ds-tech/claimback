/**
 * Our embedding model: gte-small (384 dims, mean-pooled, normalised).
 * 1st choice: the Supabase Edge Function `embed` (Supabase.ai.Session('gte-small')).
 * Fallback: @huggingface/transformers running Xenova/gte-small in this Node process.
 * The same model is used for the stored examples and for every query.
 */
import { breaker } from "@/lib/infra/breaker";
import { hashKey, namedCache } from "@/lib/infra/cache";
import { resolveService } from "@/lib/infra/services";
import { env as settings } from "@/lib/infra/env";

const EMBED_DIMS = 384;

type Extractor = (texts: string[], opts: { pooling: "mean"; normalize: boolean }) => Promise<{ tolist(): number[][] }>;
let local: Promise<Extractor> | null = null;

async function viaEdge(texts: string[]): Promise<number[][]> {
  const url = resolveService("embed").url;
  const key = settings().NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase env missing");
  const res = await fetch(url, {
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
      const { pipeline, env: transformers } = await import("@huggingface/transformers");
      transformers.cacheDir = settings().VERCEL ? "/tmp/transformers" : "./.cache/transformers";
      return (await pipeline("feature-extraction", "Xenova/gte-small", { dtype: "q8" })) as unknown as Extractor;
    })();
    local.catch(() => (local = null));
  }
  const ex = await local;
  const out = await ex(texts, { pooling: "mean", normalize: true });
  return out.tolist();
}

/** Edge function behind a circuit breaker: after 3 failures in a minute we go straight to the local model for 60 s. */
const edge = breaker("embed-edge", { failureThreshold: 3, windowMs: 60_000, cooldownMs: 60_000 });
/** Same text, same vector: identical letters (and the sample cases) skip the model entirely. */
const vectors = namedCache<number[]>("embeddings", 500, 60 * 60_000);

async function compute(texts: string[]): Promise<number[][]> {
  if (settings().EMBED_MODE !== "local") {
    try {
      return await edge.exec(() => viaEdge(texts));
    } catch {
      // open circuit or a failed call: the local copy of the same model gives the same vectors
    }
  }
  return viaLocal(texts);
}

export async function embed(texts: string[]): Promise<number[][]> {
  const clean = texts.map((t) => t.replace(/\s+/g, " ").trim().slice(0, 2000));
  const keys = clean.map(hashKey);
  const out: (number[] | undefined)[] = keys.map((k) => vectors.get(k));
  const missing = clean.filter((_, i) => !out[i]);
  if (missing.length) {
    const fresh = await compute(missing);
    let j = 0;
    out.forEach((v, i) => {
      if (!v) {
        const vector = fresh[j++];
        out[i] = vector;
        vectors.set(keys[i], vector);
      }
    });
  }
  return out.map((v) => v ?? []); // every slot was filled above
}

/** pgvector literal. */
export function toVector(v: number[]): string {
  return `[${v.map((x) => x.toFixed(6)).join(",")}]`;
}
