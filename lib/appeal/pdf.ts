import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

/** WinAnsi fonts can't draw ₹ or curly quotes; swap them for safe characters. */
export function latinSafe(s: string): string {
  return s
    .replace(/₹\s?/g, "Rs ")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "");
}

/** A plain A4 letter: 11 pt Helvetica, 56 pt margins, wrapped lines, page breaks. */
export async function letterPdf(
  body: string,
  footer = "Prepared with ClaimBack · not legal advice",
): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle("Appeal letter");
  doc.setCreator("ClaimBack");
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const size = 11,
    lh = 16,
    margin = 56,
    W = 595.28,
    H = 841.89,
    maxW = W - margin * 2;
  let page = doc.addPage([W, H]);
  let y = H - margin;
  const newPage = () => {
    page = doc.addPage([W, H]);
    y = H - margin;
  };
  for (const para of latinSafe(body).split("\n")) {
    const words = para.split(/(\s+)/);
    let line = "";
    const flush = () => {
      if (y < margin + lh) newPage();
      page.drawText(line.trimEnd(), { x: margin, y, size, font, color: rgb(0.07, 0.07, 0.07) });
      y -= lh;
      line = "";
    };
    if (!para.trim()) {
      y -= lh * 0.6;
      continue;
    }
    for (const w of words) {
      const test = line + w;
      if (font.widthOfTextAtSize(test, size) > maxW && line.trim()) {
        flush();
        line = w.trimStart();
      } else line = test;
    }
    if (line.trim()) flush();
  }
  doc.getPages().forEach((pg) => pg.drawText(footer, { x: margin, y: 28, size: 8, font, color: rgb(0.4, 0.4, 0.42) }));
  return doc.save();
}
