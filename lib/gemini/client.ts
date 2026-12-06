import "server-only";
import { errMessage, log } from "@/lib/infra/log";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import { breaker, CircuitOpenError } from "@/lib/infra/breaker";
import { namedCache } from "@/lib/infra/cache";
import { env, requireEnv } from "@/lib/infra/env";

/** True when a Gemini API key is configured. */
export function geminiReady() {
  return Boolean(env().GEMINI_API_KEY);
}
let _client: GoogleGenAI | null = null;
export function client() {
  _client ??= new GoogleGenAI({ apiKey: requireEnv("GEMINI_API_KEY") });
  return _client;
}
/** The list of usable Flash models is refreshed every 6 hours; at most this many are tried per call. */
const MODEL_LIST_TTL_MS = 6 * 60 * 60_000;
const MAX_MODELS = 4;
const modelCache = namedCache<string[]>("gemini-models", 1, MODEL_LIST_TTL_MS);
/** Newer versions first (a version step outweighs everything else), then stable over preview, then "-latest". */
const RANK = { perVersion: 10, stable: 5, latest: 1 } as const;
const rank = (name: string, version: number) =>
  version * RANK.perVersion + (/preview/.test(name) ? 0 : RANK.stable) + (/latest/.test(name) ? RANK.latest : 0);

/** Configured model first, then whatever this API key can actually use. */
const discoverFlashModels = () => modelCache.getOrLoad("flash", listFlashModels);
async function listFlashModels(): Promise<string[]> {
  const found: { name: string; score: number }[] = [];
  try {
    const pager = await client().models.list({ config: { pageSize: 100 } });
    for await (const m of pager) {
      const name = (m.name ?? "").replace(/^models\//, "");
      const actions = (m as { supportedActions?: string[] }).supportedActions ?? [];
      if (!/flash/.test(name) || /lite|image|tts|audio|live|embed|thinking|exp/.test(name)) continue;
      if (actions.length && !actions.includes("generateContent")) continue;
      const v = Number(/(\d+(?:\.\d+)?)/.exec(name)?.[1] ?? 0);
      found.push({ name, score: rank(name, v) });
    }
  } catch (e) {
    log.warn("gemini_model_list_failed", { error: errMessage(e) }); // fall through to the known names
  }
  return [
    ...new Set([
      ...found.sort((a, b) => b.score - a.score).map((x) => x.name),
      "gemini-2.5-flash",
      "gemini-flash-latest",
    ]),
  ];
}
const models = async () =>
  [...new Set([env().GEMINI_MODEL, ...(await discoverFlashModels())].filter(Boolean) as string[])].slice(0, MAX_MODELS);

const RETRYABLE = new Set([408, 429, 500, 502, 503, 504]);
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const statusOf = (e: unknown) => (e as { status?: number; code?: number })?.status ?? (e as { code?: number })?.code;

type GenParams = Parameters<GoogleGenAI["models"]["generateContent"]>[0];

/** Seconds to suggest before trying again while Gemini is busy: the breaker's cooldown. */
export const BUSY_RETRY_SECONDS = 30;

/**
 * Circuit breaker for Gemini: 5 failures (timeouts, 429, 5xx, network) within a minute open it for 30 s.
 * While open, calls fail at once and the pipeline uses its fallbacks (template explanation and letter)
 * instead of making every user wait through retries. 400/404 are about the request or model name, not
 * Gemini's health, so they don't count.
 */
const gemini = breaker("gemini", {
  failureThreshold: 5,
  windowMs: 60_000,
  cooldownMs: BUSY_RETRY_SECONDS * 1000,
  isFailure: (e) => ![400, 401, 403, 404].includes(statusOf(e) ?? 0),
});
export const geminiCircuitOpen = () => gemini.snapshot().state === "open";

/** True when Gemini is out of quota or its circuit is open: "busy, try again in a minute", not a failure. */
export function isGeminiBusy(e: unknown): boolean {
  if (e instanceof CircuitOpenError) return true;
  return statusOf(e) === 429 || /\b429\b|quota/i.test(String((e as Error)?.message ?? e));
}

/** Reading and rewriting don't need deep reasoning: keep "thinking" minimal for speed (per model family). */
function thinkingFor(model: string) {
  if (/gemini-3/.test(model)) return { thinkingLevel: ThinkingLevel.MINIMAL };
  if (/2\.5-flash/.test(model)) return { thinkingBudget: 0 };
  return undefined;
}

/** Models that rejected our thinking setting (400): later calls skip it for them. */
const noThinking = new Set<string>();

/**
 * generateContent with production guards: a per-attempt timeout, up to 3 attempts per model with exponential
 * backoff + jitter on 408/5xx/network errors, and the next model on a quota limit (429) or unknown model (404).
 * 400 with a thinking setting → the same model again without it.
 * One request = one breaker outcome: retries and model fallbacks inside a request don't each count as a failure.
 */
export async function generate(params: Omit<GenParams, "model">, timeoutMs: number, task: string) {
  return gemini.exec(() => generateOnce(params, timeoutMs, task));
}

const ATTEMPTS_PER_MODEL = 3;
/** Backoff base: longer after a quota error (429), shorter after a server error. */
const BACKOFF_MS = { quota: 4000, other: 800 } as const;
const JITTER_MS = 400;

export type FailureAction = "stop" | "retry-plain" | "next-model" | "retry";

/**
 * What to do after a failed call (pure, so it's unit tested): out of time → stop; a model that rejects our
 * thinking setting (400) → the same model without it; bad request or unknown model → next model; out of quota on
 * a model that isn't the last → next model now; other non-retryable errors → stop; otherwise retry with backoff.
 */
export function afterFailure(e: unknown, o: { usedThinking: boolean; isLastModel: boolean }): FailureAction {
  const message = (e as Error)?.message ?? "";
  if ((e as Error)?.name === "AbortError" || /aborted/i.test(message)) return "stop";
  const st = statusOf(e);
  if (st === 400 && o.usedThinking) return "retry-plain";
  if (st === 404 || st === 400) return "next-model";
  if (st === 429 && !o.isLastModel) return "next-model";
  if (st !== undefined && !RETRYABLE.has(st)) return "stop";
  return "retry";
}

const backoff = (e: unknown, attempt: number) =>
  (statusOf(e) === 429 ? BACKOFF_MS.quota : BACKOFF_MS.other) * 2 ** attempt + Math.random() * JITTER_MS;

/** One call to one model, logged with its timing and token use. */
async function call(
  params: Omit<GenParams, "model">,
  model: string,
  thinking: ReturnType<typeof thinkingFor>,
  timeoutMs: number,
) {
  const deadline = AbortSignal.timeout(timeoutMs);
  const caller = params.config?.abortSignal;
  return client().models.generateContent({
    ...params,
    model,
    config: {
      ...params.config,
      ...(thinking ? { thinkingConfig: thinking } : {}),
      abortSignal: caller ? AbortSignal.any([caller, deadline]) : deadline,
    },
  });
}

async function generateOnce(params: Omit<GenParams, "model">, timeoutMs: number, task: string) {
  let last: unknown;
  const list = await models();
  for (const [mi, model] of list.entries()) {
    for (let attempt = 0; attempt < ATTEMPTS_PER_MODEL; attempt++) {
      params.config?.abortSignal?.throwIfAborted();
      const t0 = Date.now();
      const thinking = noThinking.has(model) ? undefined : thinkingFor(model);
      try {
        const res = await call(params, model, thinking, timeoutMs);
        log.info("gemini", {
          task,
          model,
          attempt,
          thinking: Boolean(thinking),
          ms: Date.now() - t0,
          tokens: res.usageMetadata?.totalTokenCount,
        });
        return res;
      } catch (e) {
        params.config?.abortSignal?.throwIfAborted();
        last = e;
        log.warn("gemini failed", {
          task,
          model,
          attempt,
          status: statusOf(e) ?? null,
          ms: Date.now() - t0,
          reason: String((e as Error)?.message ?? "").slice(0, 160),
        });
        const action = afterFailure(e, { usedThinking: Boolean(thinking), isLastModel: mi === list.length - 1 });
        if (action === "stop") throw e;
        if (action === "next-model") break;
        if (action === "retry-plain") {
          noThinking.add(model); // this model doesn't take our thinking setting: retry it plain
          continue;
        }
        if (attempt < ATTEMPTS_PER_MODEL - 1) await sleep(backoff(e, attempt));
      }
    }
  }
  throw last instanceof Error ? last : new Error("gemini failed");
}

/** Enforce the overall deadline and cancel work that accepts a signal. */
export async function withTimeout<T>(work: Promise<T> | ((signal: AbortSignal) => Promise<T>), ms: number): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error("timeout"));
      controller.abort();
    }, ms);
  });
  try {
    const result = typeof work === "function" ? work(controller.signal) : work;
    return await Promise.race([result, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
