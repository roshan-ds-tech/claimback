/**
 * Tab and app icons. The navbar mark is thin line art, which turns to mush at 16px and vanishes on dark tab bars,
 * so the icons use the same shield and claim document, drawn bold, on a solid yellow tile.
 *   npx tsx scripts/make-favicons.ts
 */
import { writeFileSync } from "node:fs";
import sharp from "sharp";

const tile = (rounded: boolean) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
<rect width="64" height="64" rx="${rounded ? 14 : 0}" fill="#F5B700"/>
<path d="M32 7C39 11 45.5 12.6 52 12.6V29.5C52 42.6 44 51.6 32 56.6C20 51.6 12 42.6 12 29.5V12.6C18.5 12.6 25 11 32 7Z" fill="#0B0B0B"/>
<path d="M24.5 18.5H35L41 24.5V40.5Q41 43 38.5 43H24.5Q22 43 22 40.5V21Q22 18.5 24.5 18.5Z" fill="#FFFFFF"/>
<path d="M35 18.5L41 24.5H37Q35 24.5 35 22.5Z" fill="#F5B700"/>
<path d="M27.2 22.8h2.8v2.6h2.6v2.8H30v2.6h-2.8v-2.6h-2.6v-2.8h2.6Z" fill="#0B0B0B"/>
<path d="M26 34.6H37M26 38.6H33" stroke="#0B0B0B" stroke-width="2.4" stroke-linecap="round"/>
</svg>
`;

async function png(svg: string, size: number) {
  return sharp(Buffer.from(svg), { density: 600 }).resize(size, size).png().toBuffer();
}

/** A .ico holding PNG images (supported by every current browser). */
function ico(images: { size: number; data: Buffer }[]) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach((img, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(img.size >= 256 ? 0 : img.size, e);
    head.writeUInt8(img.size >= 256 ? 0 : img.size, e + 1);
    head.writeUInt16LE(1, e + 4);
    head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(img.data.length, e + 8);
    head.writeUInt32LE(offset, e + 12);
    offset += img.data.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.data)]);
}

async function main() {
  const rounded = tile(true);
  writeFileSync("public/icon.svg", rounded);
  writeFileSync("public/favicon-32.png", await png(rounded, 32));
  writeFileSync("public/icon-192.png", await png(rounded, 192));
  writeFileSync("public/icon-512.png", await png(rounded, 512));
  // iOS rounds the corners itself, so the touch icon is a full square.
  writeFileSync("public/apple-touch-icon.png", await png(tile(false), 180));
  writeFileSync(
    "public/favicon.ico",
    ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(rounded, size) })))),
  );
  console.log("icons written");
}
main();
