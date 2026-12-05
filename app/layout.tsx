import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible, Atkinson_Hyperlegible_Next, Bricolage_Grotesque, Geist_Mono, Instrument_Serif, Noto_Sans_Devanagari, Noto_Sans_Kannada } from "next/font/google";
import { Footer } from "@/components/Footer";
import { HideOnAdmin } from "@/components/HideOnAdmin";
import { Nav } from "@/components/Nav";
import { Providers } from "@/components/Providers";
import { getDict } from "@/lib/i18n/server";
import "./globals.css";

const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--f-bricolage", axes: ["opsz"], display: "swap" });
const atkinsonNext = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--f-atkinson-next", display: "swap", adjustFontFallback: false, fallback: ["Atkinson Hyperlegible", "Arial", "sans-serif"] });
const atkinson = Atkinson_Hyperlegible({ subsets: ["latin"], weight: ["400", "700"], variable: "--f-atkinson", display: "swap", preload: false });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["italic"], variable: "--f-serif", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--f-mono", display: "swap" });
const kannada = Noto_Sans_Kannada({ subsets: ["kannada"], variable: "--f-kannada", display: "swap", preload: false });
const deva = Noto_Sans_Devanagari({ subsets: ["devanagari"], variable: "--f-deva", display: "swap", preload: false });

export const metadata: Metadata = {
  title: { default: "ClaimBack — Health insurance claim rejected? Check if it’s fair", template: "%s · ClaimBack" },
  description: "Health insurance claim rejected or cut in India? Upload the insurer’s letter. ClaimBack explains it in plain words, checks it against your policy, and writes your insurance appeal. Free, no sign-up.",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: { url: "/apple-touch-icon.png", sizes: "180x180" },
  },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#0F0F10" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { lang, d } = await getDict();
  return (
    <html lang={lang} suppressHydrationWarning className={`${bricolage.variable} ${atkinsonNext.variable} ${atkinson.variable} ${kannada.variable} ${deva.variable} ${serif.variable} ${mono.variable}`}>
      <body>
        <Providers lang={lang}>
          <Nav />
          <main id="main">{children}</main>
          <HideOnAdmin>
            <Footer d={d} />
          </HideOnAdmin>
        </Providers>
      </body>
    </html>
  );
}
