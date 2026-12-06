/** What may be uploaded: PDFs and phone photos up to 20 MB. Shared by the checker and the API; the server checks the bytes again. */

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const OK_TYPE = /^(application\/pdf|image\/(jpeg|png|webp|heic|heif))$/;
const OK_NAME = /\.(pdf|jpe?g|png|webp|heic)$/i;

/** A PDF or a photo, judged by its type or, when phones send none, by its name. The server checks the bytes again. */
export const isUploadType = (f: { type: string; name: string }) => OK_TYPE.test(f.type) || OK_NAME.test(f.name);

/** Why a chosen file can't be used, or null if it's fine. */
export function fileProblem(f: { size: number; type: string; name: string }): "tooBig" | "badType" | null {
  if (f.size > MAX_UPLOAD_BYTES) return "tooBig";
  if (!isUploadType(f)) return "badType";
  return null;
}
