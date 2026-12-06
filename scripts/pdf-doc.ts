import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { latinSafe } from "@/lib/appeal/pdf";

/** A plain A4 document: first line of each page in bold, wrapped text, a "demo" footer on every page. */
export async function docPdf(title: string, pages: string[]) {
  const doc = await PDFDocument.create();
  doc.setTitle(`${title} (ClaimBack demo)`);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28,
    H = 841.89,
    m = 56,
    size = 11,
    lh = 17;
  pages.forEach((text, pi) => {
    const page = doc.addPage([W, H]);
    let y = H - m;
    latinSafe(text)
      .split("\n")
      .forEach((para, li) => {
        const f = li === 0 ? bold : font;
        let line = "";
        const flush = () => {
          page.drawText(line.trim(), { x: m, y, size: li === 0 ? 13 : size, font: f, color: rgb(0.07, 0.07, 0.07) });
          y -= lh;
          line = "";
        };
        if (!para.trim()) {
          y -= lh * 0.6;
          return;
        }
        for (const w of para.split(" ")) {
          if (f.widthOfTextAtSize(line + w, size) > W - m * 2 && line) flush();
          line += w + " ";
        }
        if (line.trim()) flush();
      });
    page.drawText(`DEMO DOCUMENT - made-up insurer and people - page ${pi + 1} of ${pages.length}`, {
      x: m,
      y: 30,
      size: 8,
      font,
      color: rgb(0.45, 0.45, 0.45),
    });
  });
  return doc.save();
}
