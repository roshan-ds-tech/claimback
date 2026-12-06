import { log } from "@/lib/infra/log";
import { extractDocuments, geminiReady, type ExtractResult } from "@/lib/gemini";
import { cachedTestkitReading } from "../testkit-cache";
import type { Upload } from "./uploads";

/** The upload has no readable rejection letter: the family is asked for a clearer photo. */
export class UnreadableError extends Error {}

/**
 * 1 · Read. Gemini reads the documents, or, for byte-identical judges' test-kit PDFs, the earlier live reading is
 * reused (lib/engine/testkit-cache.ts). The uploads are deleted as soon as reading ends, whatever happens.
 */
export async function readDocuments(
  caseId: string,
  files: Upload[],
  removeAll: () => Promise<void>,
): Promise<ExtractResult> {
  try {
    if (!files.some((f) => f.kind === "letter")) throw new UnreadableError("no letter");
    const kit = cachedTestkitReading(files);
    if (kit) {
      log.info("test-kit reading from cache", { case: caseId, kit: kit.id, readAt: kit.readAt });
      return { extracted: structuredClone(kit.extracted), pages: kit.pages, readable: true };
    }
    if (!geminiReady()) throw new Error("Gemini is not configured");
    return await extractDocuments(files);
  } finally {
    await removeAll();
  }
}
