/** The site's fonts, self-hosted by next/font. Each sets a CSS variable that globals.css uses. */
import {
  Anek_Devanagari,
  Anek_Kannada,
  Atkinson_Hyperlegible,
  Atkinson_Hyperlegible_Next,
  Bricolage_Grotesque,
  Geist_Mono,
  Hind,
  Hind_Mysuru,
  Instrument_Serif,
} from "next/font/google";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--f-bricolage",
  axes: ["opsz"],
  display: "swap",
});
// Body text font: "optional" means no late swap on slow first loads, so the main text counts for LCP immediately.
const atkinsonNext = Atkinson_Hyperlegible_Next({
  subsets: ["latin"],
  variable: "--f-atkinson-next",
  display: "optional",
  adjustFontFallback: false,
  fallback: ["Atkinson Hyperlegible", "Arial", "sans-serif"],
});
const atkinson = Atkinson_Hyperlegible({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--f-atkinson",
  display: "swap",
  preload: false,
});
const serif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["italic"],
  variable: "--f-serif",
  display: "swap",
});
const mono = Geist_Mono({ subsets: ["latin"], variable: "--f-mono", display: "swap" });
// Kannada and Hindi: Hind (body, compact and very readable) + Anek (headings, modern, matches Bricolage).
// Next.js has no fallback metrics for Hind Mysuru, so no size-matched fallback is generated for it.
const kannada = Hind_Mysuru({
  subsets: ["kannada", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--f-kannada",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
});
const kannadaD = Anek_Kannada({
  subsets: ["kannada", "latin"],
  variable: "--f-kannada-d",
  display: "swap",
  preload: false,
});
const deva = Hind({
  subsets: ["devanagari", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--f-deva",
  display: "swap",
  preload: false,
});
const devaD = Anek_Devanagari({
  subsets: ["devanagari", "latin"],
  variable: "--f-deva-d",
  display: "swap",
  preload: false,
});

/** All font variables, for the <html> element. */
export const FONT_VARIABLES = [bricolage, atkinsonNext, atkinson, serif, mono, kannada, kannadaD, deva, devaD]
  .map((f) => f.variable)
  .join(" ");
