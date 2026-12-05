import type { Metadata, Viewport } from "next";
import { Anek_Devanagari, Anek_Kannada, Atkinson_Hyperlegible, Atkinson_Hyperlegible_Next, Bricolage_Grotesque, Geist_Mono, Hind, Hind_Mysuru, Instrument_Serif } from "next/font/google";
import { preconnect } from "react-dom";
import { Footer } from "@/components/Footer";
import { HideOnAdmin } from "@/components/HideOnAdmin";
import { Nav } from "@/components/Nav";
import { Providers } from "@/components/Providers";
import { Telemetry } from "@/components/Telemetry";
import { getDict } from "@/lib/i18n/server";
import "./globals.css";

const bricolage = Bricolage_Grotesque({ subsets: ["latin"], variable: "--f-bricolage", axes: ["opsz"], display: "swap" });
// Body text font: "optional" means no late swap on slow first loads, so the main text counts for LCP immediately.
const atkinsonNext = Atkinson_Hyperlegible_Next({ subsets: ["latin"], variable: "--f-atkinson-next", display: "optional", adjustFontFallback: false, fallback: ["Atkinson Hyperlegible", "Arial", "sans-serif"] });
const atkinson = Atkinson_Hyperlegible({ subsets: ["latin"], weight: ["400", "700"], variable: "--f-atkinson", display: "swap", preload: false });
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["italic"], variable: "--f-serif", display: "swap" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--f-mono", display: "swap" });
// Kannada and Hindi: Hind (body, compact and very readable) + Anek (headings, modern, matches Bricolage).
// Next.js has no fallback metrics for Hind Mysuru, so no size-matched fallback is generated for it.
const kannada = Hind_Mysuru({ subsets: ["kannada", "latin"], weight: ["400", "500", "600", "700"], variable: "--f-kannada", display: "swap", preload: false, adjustFontFallback: false });
const kannadaD = Anek_Kannada({ subsets: ["kannada", "latin"], variable: "--f-kannada-d", display: "swap", preload: false });
const deva = Hind({ subsets: ["devanagari", "latin"], weight: ["400", "500", "600", "700"], variable: "--f-deva", display: "swap", preload: false });
const devaD = Anek_Devanagari({ subsets: ["devanagari", "latin"], variable: "--f-deva-d", display: "swap", preload: false });

const SITE = "https://claimback-plum.vercel.app";
const DESCRIPTION =
  "Health insurance claim rejected or cut in India? Upload the insurer’s letter. ClaimBack explains it in plain words, checks it against your policy with fixed rules, and files your complaint to the insurer, IRDAI or the Ombudsman. Free, no sign-up. English, Kannada, Hindi.";

/** Structured data for search engines and AI reviewers: what ClaimBack is and does. */
const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "ClaimBack",
  url: SITE,
  applicationCategory: "LegalService",
  operatingSystem: "Any (web browser)",
  inLanguage: ["en-IN", "kn-IN", "hi-IN"],
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
  description: DESCRIPTION,
  audience: { "@type": "Audience", audienceType: "Indian families with rejected or cut health insurance claims" },
  featureList: [
    "Reads health insurance rejection letters, policies, discharge summaries and hospital bills (Google Gemini)",
    "Deterministic verdict from rules based on IRDAI regulations (5-year moratorium, 36-month PED cap, accident exemption, room-rent deductions)",
    "Every reason quotes the exact line and page from the user's documents",
    "Appeal letter in English, Kannada or Hindi, filed by email to the insurer, IRDAI or the Insurance Ombudsman",
    "Pre-filled Insurance Ombudsman complaint form (Rule 14)",
    "Deadline tracking and escalation reminders",
    "Grounded question answering over the user's own documents with verified quotes",
  ],
  creator: { "@type": "Organization", name: "ClaimBack (PromptWars × UDTech India 2026)" },
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  openGraph: { type: "website", siteName: "ClaimBack", url: SITE, title: "ClaimBack: health insurance claim rejected? Check if it’s fair", description: DESCRIPTION, locale: "en_IN" },
  twitter: { card: "summary", title: "ClaimBack", description: DESCRIPTION },
  title: { default: "ClaimBack — Health insurance claim rejected? Check if it’s fair", template: "%s · ClaimBack" },
  description: DESCRIPTION,
  icons: {
    // ?v=2: browsers cache favicons hard; the version makes them fetch the new tile icon.
    icon: [
      { url: "/icon.svg?v=2", type: "image/svg+xml" },
      { url: "/favicon-32.png?v=2", sizes: "32x32", type: "image/png" },
      { url: "/favicon.ico?v=2", sizes: "16x16 32x32 48x48" },
    ],
    apple: { url: "/apple-touch-icon.png?v=2", sizes: "180x180" },
  },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#FFFFFF" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { lang, d } = await getDict();
  // Every page opens an anonymous Supabase session on load: start that connection early.
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) preconnect(process.env.NEXT_PUBLIC_SUPABASE_URL);
  return (
    <html lang={lang} suppressHydrationWarning className={`${bricolage.variable} ${atkinsonNext.variable} ${atkinson.variable} ${kannada.variable} ${kannadaD.variable} ${deva.variable} ${devaD.variable} ${serif.variable} ${mono.variable}`}>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, "\\u003c") }} />
        {/* Real-user monitoring: production only, and off for browser tests so they don't skew the numbers. */}
        {process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_TELEMETRY !== "off" && <Telemetry />}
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
