import type { supabaseAdmin } from "@/lib/supabase/admin";
import type { ExtractInput } from "@/lib/gemini";
import { isDocKind } from "@/lib/types";
import { MAX_FILE_BYTES, sniff } from "@/lib/infra/filetype";

type Supabase = ReturnType<typeof supabaseAdmin>;
export type Upload = ExtractInput[number];

/** The case's uploads, typed by their bytes (not their names), and a way to delete them all. */
export async function loadUploads(
  sb: Supabase,
  caseId: string,
): Promise<{ files: Upload[]; removeAll: () => Promise<void> }> {
  const { data: listing } = await sb.storage.from("uploads").list(caseId);
  const read = async (objName: string): Promise<Upload | null> => {
    const [kind, ...rest] = objName.split("__");
    if (!isDocKind(kind)) return null;
    const { data: blob } = await sb.storage.from("uploads").download(`${caseId}/${objName}`);
    if (!blob || blob.size === 0 || blob.size > MAX_FILE_BYTES) return null;
    const data = Buffer.from(await blob.arrayBuffer());
    // Trust the bytes, not the file name: only real PDFs and photos reach Gemini.
    const type = sniff(data);
    return type ? { kind, name: rest.join("__"), mimeType: type.mime, data } : null;
  };
  // Downloaded in parallel; the order of the listing is kept.
  const files = (await Promise.all((listing ?? []).map((obj) => read(obj.name)))).filter((f) => f !== null);
  const removeAll = async () => {
    if (listing?.length) await sb.storage.from("uploads").remove(listing.map((o) => `${caseId}/${o.name}`));
  };
  return { files, removeAll };
}
