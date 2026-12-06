/**
 * Gemini reads documents and writes text. It never decides the verdict.
 *   client.ts   the API client: model discovery, retries, fallback, circuit breaker
 *   extract.ts  READ: documents → structured facts with exact quotes
 *   explain.ts  WRITE: the engine's findings → plain explanation and letter
 *   ask.ts      ASK: a family's question → an answer grounded in their own documents
 */
export { BUSY_RETRY_SECONDS, geminiCircuitOpen, geminiReady, isGeminiBusy, withTimeout } from "./client";
export { extractDocuments, type ExtractInput, type ExtractResult } from "./extract";
export { explainAndWrite, type ExplainOut } from "./explain";
export { askDocuments, type AskAnswer, type AskSource } from "./ask";
