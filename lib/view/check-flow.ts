/** Pure helpers behind the checker (upload → analyse): no React, no browser APIs, unit tested directly. */
export { DOC_KINDS } from "@/lib/types";

export { fileProblem, isUploadType, MAX_UPLOAD_BYTES } from "@/lib/uploads";

export const sizeLabel = (bytes: number) =>
  bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

export type SseEvent = { event: string | undefined; data: Record<string, unknown> };

/** Splits a server-sent-events buffer into complete events, returning the unfinished tail to keep for the next chunk. */
export function readSse(buffer: string): { events: SseEvent[]; rest: string } {
  const parts = buffer.split("\n\n");
  const rest = parts.pop() ?? "";
  const events = parts.map((part) => ({
    event: /^event: (\w+)/m.exec(part)?.[1],
    data: JSON.parse(/^data: (.*)$/m.exec(part)?.[1] ?? "{}") as Record<string, unknown>,
  }));
  return { events, rest };
}

/** Progress stage shown for each server event: 0 reading, 1 checking, 2 writing. */
export const STAGE_OF: Record<string, number> = { reading: 0, checking: 1, writing: 2 };

export type CheckError = "unreadable" | "busy" | "aibusy" | "generic";
/** An error event's code → what to show. "busy" from the analysis means the AI quota, which retries by itself. */
export const errorFor = (code: unknown): CheckError =>
  code === "unreadable" ? "unreadable" : code === "busy" ? "aibusy" : "generic";

/** The progress bar: a head start inside each stage, full when done. */
export const analysingPct = (stage: number) => Math.min(100, Math.round((stage / 3) * 100 + (stage < 3 ? 18 : 0)));

const AI_RETRY_SECONDS = 20;
const AI_RETRY_ATTEMPTS = 3;
/** The next automatic retry after the AI was busy, or null once the attempts are used up. */
export function nextAiRetry(prev: { attempt: number } | null): { left: number; attempt: number } | null {
  const attempt = (prev?.attempt ?? 0) + 1;
  return attempt <= AI_RETRY_ATTEMPTS ? { left: AI_RETRY_SECONDS, attempt } : null;
}
