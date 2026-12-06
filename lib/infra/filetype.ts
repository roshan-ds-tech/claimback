/** Identify an upload by its first bytes, not its name. Only PDF and common photo formats are accepted. */
export type Sniffed = {
  mime: "application/pdf" | "image/jpeg" | "image/png" | "image/webp" | "image/heic";
  ext: string;
} | null;

export function sniff(buf: Uint8Array): Sniffed {
  const b = (i: number) => buf[i];
  const ascii = (from: number, to: number) => String.fromCharCode(...buf.slice(from, to));
  if (buf.length < 12) return null;
  if (ascii(0, 5) === "%PDF-") return { mime: "application/pdf", ext: "pdf" };
  if (b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b(0) === 0x89 && ascii(1, 4) === "PNG") return { mime: "image/png", ext: "png" };
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { mime: "image/webp", ext: "webp" };
  if (ascii(4, 8) === "ftyp" && /^(heic|heix|hevc|heim|heis|mif1|msf1)$/.test(ascii(8, 12)))
    return { mime: "image/heic", ext: "heic" };
  return null;
}

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
/** Above this total, files go to Gemini through the Files API instead of inline data. */
export const INLINE_LIMIT_BYTES = 14 * 1024 * 1024;
