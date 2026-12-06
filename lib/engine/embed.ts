/**
 * Our embedding model: gte-small (384 dims, mean-pooled, normalised).
 * 1st choice: the Supabase Edge Function `embed` (Supabase.ai.Session('gte-small')).
 * Fallback: @huggingface/transformers running Xenova/gte-small in this Node process.
 * The same model is used for the stored examples and for every query.
 */
import { log } from "@/lib/infra/log";
import { breaker } from "@/lib/infra/breaker";
import { hashKey, namedCache } from "@/lib/infra/cache";
import { resolveService } from "@/lib/infra/services";
import { env as settings } from "@/lib/infra/env";

const EMBED_DIMS = 384;
const MAX_TEXT_CHARS = 2000;
const EDGE_TIMEOUT_MS = 20_000;

type Extractor = (texts: string[], opts: { pooling: "mean"; normalize: boolean }) => Promise<{ tolist(): number[][] }>;
let local: Promise<Extractor> | null = null;

/** Every input must have one complete vector before any of the batch enters the cache. */
function checkedBatch(value: unknown, count: number): number[][] {
  if (
    !Array.isArray(value) ||
    value.length !== count ||
    !value.every((row: unknown) => Array.isArray(row) && row.length === EMBED_DIMS && row.every(Number.isFinite))
  ) {
    throw new Error("bad embedding");
  }
  return value;
}

async function viaEdge(texts: string[]): Promise<number[][]> {
  const url = resolveService("embed").url;
  const key = settings().NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error("Supabase env missing");
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${key}`, apikey: key },
    body: JSON.stringify({ texts }),
    signal: AbortSignal.timeout(EDGE_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`embed function ${res.status}`);
  const json = await res.json();
  return checkedBatch(json?.embeddings, texts.length);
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
  return checkedBatch(out.tolist(), texts.length);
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
      log.warn("embedding service unavailable, using local model");
    }
  }
  return viaLocal(texts);
}

/** Embed normalized text, reusing cached vectors and preserving input order. */
export async function embed(texts: string[]): Promise<number[][]> {
  const clean = texts.map((t) => t.replace(/\s+/g, " ").trim().slice(0, MAX_TEXT_CHARS));
  const batch = new Map<string, number[]>();
  const missing: string[] = [];
  for (const text of new Set(clean)) {
    const cached = vectors.get(hashKey(text));
    if (cached) batch.set(text, cached);
    else missing.push(text);
  }
  if (missing.length) {
    const fresh = await compute(missing);
    missing.forEach((text, index) => {
      batch.set(text, fresh[index]);
      vectors.set(hashKey(text), fresh[index]);
    });
  }
  return clean.map((text) => {
    const vector = batch.get(text);
    if (!vector) throw new Error("missing embedding");
    return vector;
  });
}

/** pgvector literal. */
export function toVector(v: number[]): string {
  return `[${v.map((x) => x.toFixed(6)).join(",")}]`;
}
